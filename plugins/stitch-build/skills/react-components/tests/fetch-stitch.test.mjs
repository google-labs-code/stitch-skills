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
function createCurlStub(binDir, argsLogPath) {
  const stubPath = path.join(binDir, 'curl');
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
  printf '<html>hello world</html>' > "$out"
fi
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
}
