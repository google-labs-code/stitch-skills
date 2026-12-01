import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/upload_to_stitch.py', import.meta.url));
const PYTHON = process.env.PYTHON || 'python3';
const KEY = 'test-key-do-not-forward';

// Async spawn: the local test servers live in this process, so a blocking
// spawnSync would prevent them from answering the script.
function runUpload(args) {
  return new Promise((resolve) => {
    const p = spawn(PYTHON, [script, ...args]);
    let stdout = '';
    let stderr = '';
    p.stdout.on('data', (c) => (stdout += c));
    p.stderr.on('data', (c) => (stderr += c));
    p.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}

function startServer(handler) {
  const requests = [];
  const server = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      requests.push({ method: req.method, url: req.url, key: req.headers['x-goog-api-key'] ?? null });
      handler(req, res);
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, requests, origin: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

const okJson = (req, res) => {
  res.setHeader('content-type', 'application/json');
  res.end('{"ok":true}');
};

function withHtmlFile(fn) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'stitch-upload-sec-'));
  const file = path.join(dir, 'page.html');
  writeFileSync(file, '<html><body>test</body></html>');
  return fn(file).finally(() => rmSync(dir, { recursive: true, force: true }));
}

for (const code of [301, 302, 303]) {
  test(`does not forward the API key when the API responds with a ${code} redirect`, () =>
    withHtmlFile(async (file) => {
      const other = await startServer(okJson);
      const api = await startServer((req, res) => {
        res.statusCode = code;
        res.setHeader('location', `${other.origin}/collect`);
        res.end();
      });
      try {
        const res = await runUpload(['--project-id', '123', '--file-path', file, '--api-key', KEY, '--api-url', api.origin]);
        assert.equal(other.requests.length, 0, `redirect target must not be contacted: ${JSON.stringify(other.requests)}`);
        assert.equal(api.requests.length, 1);
        assert.equal(res.status, 1, 'a redirect must be reported as a failure, not a successful upload');
        assert.match(res.stdout, /Refusing to follow redirect/);
      } finally {
        other.server.close();
        api.server.close();
      }
    }));
}

const badProjectIds = [
  '123/screens/999:delete?x=',
  '123?alt=media',
  '123#',
  '..',
  '../../v1/other',
  '123/../456',
  '123%2Fx',
  '123 456',
  'projects/123/screens/999:delete?x=',
];

for (const projectId of badProjectIds) {
  test(`rejects project id that could rewrite the request URL: ${JSON.stringify(projectId)}`, () =>
    withHtmlFile(async (file) => {
      const api = await startServer(okJson);
      try {
        const res = await runUpload(['--project-id', projectId, '--file-path', file, '--api-key', KEY, '--api-url', api.origin]);
        assert.equal(res.status, 1);
        assert.match(res.stdout, /Invalid --project-id/);
        assert.equal(api.requests.length, 0, 'no request may be sent for an invalid project id');
      } finally {
        api.server.close();
      }
    }));
}

test('valid project id posts to the exact batchCreate path with the key (positive control)', () =>
  withHtmlFile(async (file) => {
    const api = await startServer(okJson);
    try {
      const res = await runUpload(['--project-id', 'abc-123_XYZ', '--file-path', file, '--api-key', KEY, '--api-url', api.origin]);
      assert.equal(res.status, 0, res.stdout + res.stderr);
      assert.deepEqual(api.requests, [
        { method: 'POST', url: '/v1/projects/abc-123_XYZ/screens:batchCreate', key: KEY },
      ]);
    } finally {
      api.server.close();
    }
  }));

for (const apiUrl of ['http://stitch.example.com', 'ftp://127.0.0.1', 'stitch.googleapis.com', 'https://']) {
  test(`rejects --api-url that would send the key insecurely or nowhere: ${apiUrl}`, () =>
    withHtmlFile(async (file) => {
      const res = await runUpload(['--project-id', '123', '--file-path', file, '--api-key', KEY, '--api-url', apiUrl]);
      assert.equal(res.status, 1);
      assert.match(res.stdout, /Invalid --api-url/);
    }));
}

test('default --api-url (https://stitch.googleapis.com) passes validation', () =>
  withHtmlFile(async (file) => {
    // Use an unsupported extension so the script exits right after validation
    // without touching the network.
    const txt = file.replace(/\.html$/, '.txt');
    writeFileSync(txt, 'x');
    const res = await runUpload(['--project-id', '123', '--file-path', txt, '--api-key', KEY]);
    assert.doesNotMatch(res.stdout, /Invalid --api-url|Invalid --project-id/);
    assert.match(res.stdout, /Unsupported file type/);
  }));
