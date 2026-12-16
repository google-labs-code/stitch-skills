import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const downloadScripts = [
  {
    name: 'react-components/fetch-stitch.sh',
    path: fileURLToPath(new URL('../scripts/fetch-stitch.sh', import.meta.url)),
  },
  {
    name: 'react-native/fetch-stitch.sh',
    path: fileURLToPath(new URL('../../react-native/scripts/fetch-stitch.sh', import.meta.url)),
  },
  {
    name: 'remotion/download-stitch-asset.sh',
    path: fileURLToPath(new URL('../../remotion/scripts/download-stitch-asset.sh', import.meta.url)),
  },
];

// Create a stub `curl` binary that records argv and writes a dummy payload to -o.
function createCurlStub(binDir, argsLogPath, payload = '<html>hello world</html>', exitCode = 0) {
  const stubPath = path.join(binDir, 'curl');
  const payloadPath = path.join(binDir, 'curl-payload.bin');
  writeFileSync(payloadPath, payload, 'utf8');
  const stub = `#!/bin/bash
printf '%s\\n' "$@" > ${JSON.stringify(argsLogPath)}
out=""
while [ $# -gt 0 ]; do
  if [ "$1" = "--" ]; then
    shift
    break
  fi
  if [ "$1" = "-o" ]; then
    out="$2"
    shift 2
    continue
  fi
  shift
done
if [ -n "$out" ]; then
  cp ${JSON.stringify(payloadPath)} "$out"
fi
exit ${exitCode}
`;
  writeFileSync(stubPath, stub, 'utf8');
  chmodSync(stubPath, 0o755);
}

for (const { name, path: scriptPath } of downloadScripts) {
  test(`${name} exits with error if arguments are missing`, () => {
    const res = spawnSync('bash', [scriptPath], { encoding: 'utf8' });
    assert.equal(res.status, 1);
    assert.match(res.stdout, /Usage:/);
  });

  test(`${name} rejects file://, http://, and curl option-injection URLs`, () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'stitch-fetch-reject-'));
    try {
      const secretFile = path.join(tmpDir, 'secret.txt');
      writeFileSync(secretFile, 'DO_NOT_COPY');
      const output = path.join(tmpDir, 'nested', 'out.html');

      for (const badUrl of [
        pathToFileURL(secretFile).href,
        'http://example.com/screen.html',
        '-K',
        '--config=/etc/passwd',
        '-D/tmp/headers',
      ]) {
        const res = spawnSync('bash', [scriptPath, badUrl, output], { encoding: 'utf8' });
        assert.equal(res.status, 1, `Expected exit 1 for ${badUrl}`);
        assert.equal(existsSync(output), false, `Output must not be created for ${badUrl}`);
      }
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test(`${name} creates target directory and passes --proto '=https' --proto-redir '=https' -- before URL`, () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'stitch-fetch-ok-'));
    try {
      const argsLog = path.join(tmpDir, 'curl-args.txt');
      createCurlStub(tmpDir, argsLog);

      const nestedOutput = path.join(tmpDir, 'nested', 'designs', 'test.html');
      assert.equal(existsSync(path.dirname(nestedOutput)), false);

      const url = 'https://storage.googleapis.com/stitch/screen.html';
      const res = spawnSync('bash', [scriptPath, url, nestedOutput], {
        encoding: 'utf8',
        env: { ...process.env, PATH: `${tmpDir}:${process.env.PATH}` },
      });

      assert.equal(res.status, 0, res.stdout + res.stderr);
      assert.equal(existsSync(nestedOutput), true);
      assert.equal(readFileSync(nestedOutput, 'utf8'), '<html>hello world</html>');

      const argv = readFileSync(argsLog, 'utf8').trim().split('\n');
      const protoIdx = argv.indexOf('--proto');
      assert.ok(protoIdx !== -1 && argv[protoIdx + 1] === '=https', `missing --proto =https: ${argv}`);
      const redirIdx = argv.indexOf('--proto-redir');
      assert.ok(redirIdx !== -1 && argv[redirIdx + 1] === '=https', `missing --proto-redir =https: ${argv}`);
      const sepIdx = argv.indexOf('--');
      assert.ok(sepIdx !== -1 && argv[sepIdx + 1] === url, `missing -- before URL: ${argv}`);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test(`${name} preserves an existing output on transfer and JSON errors`, () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'stitch-fetch-preserve-'));
    try {
      const output = path.join(tmpDir, 'screen.html');
      const argsLog = path.join(tmpDir, 'curl-args.txt');
      const env = { ...process.env, PATH: `${tmpDir}:${process.env.PATH}`, STITCH_API_KEY: 'test-key' };
      for (const { url, payload, exitCode } of [
        { url: 'https://example.com/screen.html', payload: 'partial transfer', exitCode: 28 },
        { url: 'https://stitch.googleapis.com/v1/projects/p/files/f:download', payload: '{}', exitCode: 0 },
      ]) {
        writeFileSync(output, 'previous download');
        createCurlStub(tmpDir, argsLog, payload, exitCode);
        const res = spawnSync('bash', [scriptPath, url, output], { encoding: 'utf8', env });
        assert.equal(res.status, 1, res.stdout + res.stderr);
        assert.equal(readFileSync(output, 'utf8'), 'previous download');
      }
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test(`${name} fails fast on Stitch :download URLs without STITCH_API_KEY`, () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'stitch-fetch-noauth-'));
    try {
      const output = path.join(tmpDir, 'out.html');
      const env = { ...process.env };
      delete env.STITCH_API_KEY;
      const url = 'https://stitch.googleapis.com/v1/projects/123/files/abc:download';
      const res = spawnSync('bash', [scriptPath, url, output], { encoding: 'utf8', env });
      assert.equal(res.status, 1);
      assert.match(res.stdout, /download_file/);
      assert.equal(existsSync(output), false);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test(`${name} authenticates and unwraps Stitch :download HTML JSON`, () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'stitch-fetch-html-'));
    try {
      const argsLog = path.join(tmpDir, 'curl-args.txt');
      createCurlStub(tmpDir, argsLog, JSON.stringify({ dataString: '<!DOCTYPE html><p>hi</p>' }));
      const output = path.join(tmpDir, 'screen.html');
      const url = 'https://stitch.googleapis.com/v1/projects/123/files/abc:download';
      const res = spawnSync('bash', [scriptPath, url, output], {
        encoding: 'utf8',
        env: { ...process.env, PATH: `${tmpDir}:${process.env.PATH}`, STITCH_API_KEY: 'test-key-123' },
      });
      assert.equal(res.status, 0, res.stdout + res.stderr);
      assert.equal(readFileSync(output, 'utf8'), '<!DOCTYPE html><p>hi</p>');
      const argv = readFileSync(argsLog, 'utf8').trim().split('\n');
      assert.ok(argv.includes('X-Goog-Api-Key: test-key-123'), `missing API key header: ${argv}`);
      assert.equal(argv.includes('-L'), false, `must not follow redirects when sending API key: ${argv}`);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test(`${name} authenticates and base64-decodes Stitch :download image JSON`, () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'stitch-fetch-img-'));
    try {
      const argsLog = path.join(tmpDir, 'curl-args.txt');
      const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      createCurlStub(
        tmpDir,
        argsLog,
        JSON.stringify({
          dataString: pngBytes.toString('base64'),
          imageMetadata: { width: 1280, height: 800, mimeType: 'image/png' },
        }),
      );
      const output = path.join(tmpDir, 'screen.png');
      const url = 'https://stitch.googleapis.com/v1/projects/123/files/img1:download';
      const res = spawnSync('bash', [scriptPath, url, output], {
        encoding: 'utf8',
        env: { ...process.env, PATH: `${tmpDir}:${process.env.PATH}`, STITCH_API_KEY: 'test-key-123' },
      });
      assert.equal(res.status, 0, res.stdout + res.stderr);
      assert.deepEqual(readFileSync(output), pngBytes);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test(`${name} never sends STITCH_API_KEY to non-Stitch URLs`, () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'stitch-fetch-noleak-'));
    try {
      const argsLog = path.join(tmpDir, 'curl-args.txt');
      createCurlStub(tmpDir, argsLog, '<html>plain</html>');
      const output = path.join(tmpDir, 'plain.html');
      const url = 'https://example.com/v1/projects/123/files/abc:download';
      const res = spawnSync('bash', [scriptPath, url, output], {
        encoding: 'utf8',
        env: { ...process.env, PATH: `${tmpDir}:${process.env.PATH}`, STITCH_API_KEY: 'secret-key' },
      });
      assert.equal(res.status, 0, res.stdout + res.stderr);
      const argv = readFileSync(argsLog, 'utf8');
      assert.equal(argv.includes('secret-key'), false, `API key leaked to non-Stitch host: ${argv}`);
      assert.equal(readFileSync(output, 'utf8'), '<html>plain</html>');
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
}
