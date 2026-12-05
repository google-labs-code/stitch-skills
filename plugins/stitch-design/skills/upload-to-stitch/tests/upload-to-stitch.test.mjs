import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const script = fileURLToPath(new URL('../scripts/upload_to_stitch.py', import.meta.url));
const scriptsDir = path.dirname(script);

function runUpload({ projectId, file, apiUrl = 'https://stitch.googleapis.com', env }) {
  return spawnSync(
    'python3',
    [script, '--project-id', projectId, '--file-path', file, '--api-key', 'test-key', '--api-url', apiUrl],
    { encoding: 'utf8', timeout: 10000, env: { ...process.env, ...env } },
  );
}

// Helper to run call_batch_create_screens with a mock urlopen (no real network).
function runCallBatchCreate({ apiUrl, projectId, responseMode = 'json' }) {
  const pyCode = `
import io, json, sys
sys.path.insert(0, ${JSON.stringify(scriptsDir)})
import upload_to_stitch as m

captured = {}

class FakeResp:
  def __init__(self, body):
    self._body = body
  def getcode(self):
    return 200
  def read(self):
    return self._body
  def __enter__(self):
    return self
  def __exit__(self, *args):
    return False

def fake_urlopen(req, **kwargs):
  captured["url"] = req.full_url
  captured["body"] = req.data.decode("utf-8")
  captured["api_key"] = req.get_header("X-goog-api-key")
  if ${JSON.stringify(responseMode)} == "html":
    return FakeResp(b"<html><body>gateway page \\xff\\xfe</body></html>")
  return FakeResp(json.dumps({"screens": []}).encode("utf-8"))

res = m.call_batch_create_screens(
    api_url=${JSON.stringify(apiUrl)},
    api_key="test-key",
    project_id=${JSON.stringify(projectId)},
    requests=[{"screen": {"title": "Test"}}],
    create_screen_instances=True,
    urlopen=fake_urlopen,
)
print("CAPTURED_JSON:" + json.dumps({"captured": captured, "result": res}))
`;
  return spawnSync('python3', ['-c', pyCode], { encoding: 'utf8', timeout: 10000 });
}

test('upload_to_stitch help displays --create-screen-instances flag', () => {
  const res = spawnSync('python3', [script, '--help'], { encoding: 'utf8' });
  assert.equal(res.status, 0, res.stdout + res.stderr);
  assert.match(res.stdout, /--create-screen-instances/);
  assert.match(res.stdout, /--no-create-screen-instances/);
});

test('upload_to_stitch accepts --create-screen-instances and --no-create-screen-instances flags', () => {
  for (const [flag, expected] of [
    ['--create-screen-instances', true],
    ['--no-create-screen-instances', false],
  ]) {
    const pyCode = `
import json, sys
sys.path.insert(0, ${JSON.stringify(scriptsDir)})
import upload_to_stitch as m
sys.argv = ["upload_to_stitch.py", "--project-id", "test-project", "--file-path", "page.html", "--api-key", "test-key", ${JSON.stringify(flag)}]
args = m.parse_args()
print(json.dumps({"create_screen_instances": args.create_screen_instances}))
`;
    const res = spawnSync('python3', ['-c', pyCode], { encoding: 'utf8', timeout: 5000 });
    assert.equal(res.status, 0, res.stdout + res.stderr);
    assert.equal(JSON.parse(res.stdout.trim()).create_screen_instances, expected);
  }
});

test('upload_to_stitch rejects unsupported file extensions', () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'stitch-upload-'));
  try {
    const txtFile = path.join(tmpDir, 'test.txt');
    writeFileSync(txtFile, 'hello');

    const res = spawnSync(
      'python3',
      [script, '--project-id', 'test-project', '--file-path', txtFile, '--api-key', 'test-key'],
      { encoding: 'utf8' },
    );

    assert.equal(res.status, 1);
    assert.match(res.stdout, /Error: Unsupported file type '\.txt'/);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('upload_to_stitch strips a leading projects/ prefix from --project-id', () => {
  const res = runCallBatchCreate({
    apiUrl: 'https://stitch.googleapis.com',
    projectId: 'projects/12345',
  });

  assert.equal(res.status, 0, res.stdout + res.stderr);
  const line = res.stdout.split('\n').find((l) => l.startsWith('CAPTURED_JSON:'));
  assert.ok(line, res.stdout);
  const { captured } = JSON.parse(line.slice('CAPTURED_JSON:'.length));
  assert.equal(captured.url, 'https://stitch.googleapis.com/v1/projects/12345/screens:batchCreate');
  assert.equal(JSON.parse(captured.body).parent, 'projects/12345');
  assert.equal(captured.api_key, 'test-key');
});

test('upload_to_stitch strips trailing /mcp from Stitch API URLs and allows sandbox hosts', () => {
  for (const [inputUrl, expectedBase] of [
    ['https://stitch.googleapis.com/mcp', 'https://stitch.googleapis.com'],
    ['https://stitch.googleapis.com/mcp/', 'https://stitch.googleapis.com'],
    ['https://stitch.googleapis.com/mcp/v1', 'https://stitch.googleapis.com'],
    ['https://stitch.googleapis.com/mcp/v2', 'https://stitch.googleapis.com'],
    ['https://stitch.googleapis.com/mcp/v2/', 'https://stitch.googleapis.com'],
    ['https://staging-stitch.sandbox.googleapis.com/mcp', 'https://staging-stitch.sandbox.googleapis.com'],
    ['https://staging-stitch.sandbox.googleapis.com/mcp/v2', 'https://staging-stitch.sandbox.googleapis.com'],
  ]) {
    const res = runCallBatchCreate({
      apiUrl: inputUrl,
      projectId: '12345',
    });
    assert.equal(res.status, 0, `Failed for ${inputUrl}:\n${res.stdout}\n${res.stderr}`);
    const line = res.stdout.split('\n').find((l) => l.startsWith('CAPTURED_JSON:'));
    assert.ok(line, res.stdout);
    const { captured } = JSON.parse(line.slice('CAPTURED_JSON:'.length));
    assert.equal(captured.url, `${expectedBase}/v1/projects/12345/screens:batchCreate`);
  }
});

test('upload_to_stitch rejects non-https, untrusted hosts, credentials, and unexpected paths in --api-url', () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'stitch-upload-'));
  try {
    const dummyFile = path.join(tmpDir, 'page.html');
    writeFileSync(dummyFile, '<html><body>test</body></html>');

    const cases = [
      ['http://stitch.googleapis.com', /must use https:\/\//],
      ['http://127.0.0.1:8080', /must use https:\/\//],
      ['file:///etc/passwd', /must use https:\/\//],
      ['https://evil.example.com', /not an allowed Stitch API host/],
      ['https://stitch.googleapis.com.evil.example.com', /not an allowed Stitch API host/],
      ['https://stitch.googleapis.com@evil.example.com', /must not contain credentials/],
      ['https://stitch.googleapis.com/unexpected/path', /unexpected path/],
      ['https://stitch.googleapis.com?foo=bar', /must not include query parameters/],
    ];

    for (const [badUrl, pattern] of cases) {
      const res = runUpload({
        projectId: 'test-project',
        file: dummyFile,
        apiUrl: badUrl,
      });
      assert.equal(res.status, 1, `Expected exit 1 for ${badUrl}`);
      assert.match(res.stdout, pattern, `Unexpected output for ${badUrl}: ${res.stdout}`);
      assert.doesNotMatch(res.stderr, /Traceback/);
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('upload_to_stitch rejects empty or traversal --project-id values', () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'stitch-upload-'));
  try {
    const dummyFile = path.join(tmpDir, 'page.html');
    writeFileSync(dummyFile, '<html><body>test</body></html>');

    const emptyRes = runUpload({
      projectId: 'projects/',
      file: dummyFile,
    });
    assert.equal(emptyRes.status, 1);
    assert.match(emptyRes.stdout, /Error: --project-id must not be empty/);
    assert.doesNotMatch(emptyRes.stderr, /Traceback/);

    for (const badId of ['../../other', '123/456', '..', '123?x=1']) {
      const res = runUpload({
        projectId: badId,
        file: dummyFile,
      });
      assert.equal(res.status, 1, `Expected rejection for project-id ${badId}`);
      assert.match(res.stdout, /Error: Invalid --project-id/);
      assert.doesNotMatch(res.stderr, /Traceback/);
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('upload_to_stitch rejects a directory passed as --file-path', () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'stitch-upload-'));
  try {
    const dirAsFile = path.join(tmpDir, 'dir.html');
    mkdirSync(dirAsFile);

    const res = runUpload({
      projectId: 'test-project',
      file: dirAsFile,
    });

    assert.equal(res.status, 1);
    assert.match(res.stdout, /Error: Not a file:/);
    assert.doesNotMatch(res.stderr, /Traceback/);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('upload_to_stitch handles a non-JSON 200 response cleanly', () => {
  const res = runCallBatchCreate({
    apiUrl: 'https://stitch.googleapis.com',
    projectId: 'test-project',
    responseMode: 'html',
  });

  assert.equal(res.status, 1);
  assert.match(res.stdout, /Error: Response was not valid JSON/);
  assert.doesNotMatch(res.stderr, /Traceback/);
});

// SSL_CERT_FILE must win over certifi: point it at a bundle with a single
// certificate and check the loaded context holds exactly that one.
const certifiCheck = spawnSync('python3', ['-c', 'import certifi; print(certifi.where())'], { encoding: 'utf8' });
const hasCertifi = certifiCheck.status === 0;

test('upload_to_stitch prefers SSL_CERT_FILE over certifi', { skip: !hasCertifi }, () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'stitch-upload-'));
  try {
    const bundle = readFileSync(certifiCheck.stdout.trim(), 'utf8');
    const singleCert = path.join(tmpDir, 'one.pem');
    writeFileSync(singleCert, `${bundle.split('-----END CERTIFICATE-----')[0]}-----END CERTIFICATE-----\n`);

    const code = `import sys; sys.path.insert(0, ${JSON.stringify(scriptsDir)}); import upload_to_stitch as m; print(len(m._SSL_CONTEXT.get_ca_certs()))`;
    const res = spawnSync('python3', ['-c', code], {
      encoding: 'utf8',
      env: { ...process.env, SSL_CERT_FILE: singleCert },
    });

    assert.equal(res.status, 0, res.stderr);
    assert.equal(res.stdout.trim(), '1');
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});
