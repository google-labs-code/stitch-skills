import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  isSandboxLaunchError,
  launchBrowserWithSandboxFallback,
  validateSnapshotUrl,
} from '../scripts/snapshot_security.ts';

const snapshotSource = fs.readFileSync(new URL('../scripts/snapshot.ts', import.meta.url), 'utf8');

test('validateSnapshotUrl accepts http and https URLs only', () => {
  assert.equal(validateSnapshotUrl('http://localhost:5173/app').protocol, 'http:');
  assert.equal(validateSnapshotUrl('https://example.com/pricing').protocol, 'https:');

  for (const bad of [
    'file:///etc/passwd',
    'FILE:///etc/hosts',
    'javascript:alert(1)',
    'data:text/html,<h1>hi</h1>',
    'chrome://settings',
    'ftp://example.com/file',
    'not a url',
  ]) {
    assert.throws(() => validateSnapshotUrl(bad), /URL/, `expected rejection for ${bad}`);
  }
});

test('launchBrowserWithSandboxFallback tries sandboxed first and falls back only on sandbox errors', async () => {
  const calls = [];
  const sandboxFallback = async (args) => {
    calls.push(args);
    if (calls.length === 1) {
      throw new Error('Running as root without --no-sandbox is not supported');
    }
    return 'browser';
  };

  assert.equal(
    await launchBrowserWithSandboxFallback(sandboxFallback, ['--window-size=1280,800']),
    'browser',
  );
  assert.deepEqual(calls[0], ['--disable-dev-shm-usage', '--window-size=1280,800']);
  assert.deepEqual(calls[1], [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--window-size=1280,800',
  ]);

  assert.ok(isSandboxLaunchError(new Error('Failed to move to new namespace: Operation not permitted')));
  assert.ok(!isSandboxLaunchError(new Error('Timed out after 30000 ms while trying to connect to the browser')));

  let attempts = 0;
  const nonSandboxError = async () => {
    attempts++;
    throw new Error('Timed out after 30000 ms while trying to connect to the browser');
  };
  await assert.rejects(() => launchBrowserWithSandboxFallback(nonSandboxError), /Timed out/);
  assert.equal(attempts, 1);
});

test('snapshot.ts uses validateSnapshotUrl and launchBrowserWithSandboxFallback', () => {
  assert.match(snapshotSource, /from '\.\/snapshot_security\.ts'/);
  assert.match(snapshotSource, /validateSnapshotUrl\(opts\.url\)/);
  assert.match(snapshotSource, /launchBrowserWithSandboxFallback\(/);
  assert.doesNotMatch(snapshotSource, /'--no-sandbox'/);
  assert.doesNotMatch(snapshotSource, /'--disable-setuid-sandbox'/);
});
