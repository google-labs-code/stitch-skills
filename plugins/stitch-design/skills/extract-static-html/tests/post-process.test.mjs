import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { getMime, inlineImages, resolveLocalFile } from '../scripts/post_process.ts';

test('getMime returns MIME type only for allowlisted image extensions', () => {
  assert.equal(getMime('logo.png'), 'image/png');
  assert.equal(getMime('icon.SVG'), 'image/svg+xml');
  assert.equal(getMime('hero.webp'), 'image/webp');
  assert.equal(getMime('.env'), null);
  assert.equal(getMime('/etc/passwd'), null);
  assert.equal(getMime('bundle.js'), null);
  assert.equal(getMime('secrets.json'), null);
});

test('resolveLocalFile allows images inside baseDir and rejects paths outside baseDir', () => {
  const outerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stitch-post-process-'));
  try {
    const baseDir = path.join(outerDir, 'app');
    const assetsDir = path.join(baseDir, 'assets');
    fs.mkdirSync(assetsDir, { recursive: true });

    const insideImg = path.join(assetsDir, 'logo.png');
    fs.writeFileSync(insideImg, Buffer.from([0x89, 0x50, 0x4e, 0x47]));

    const insideSecret = path.join(baseDir, '.env');
    fs.writeFileSync(insideSecret, 'API_KEY=secret\n');

    const outsideImg = path.join(outerDir, 'outside.png');
    fs.writeFileSync(outsideImg, Buffer.from([0x89, 0x50, 0x4e, 0x47]));

    const outsideSecret = path.join(outerDir, 'secret.txt');
    fs.writeFileSync(outsideSecret, 'TOP_SECRET\n');

    // Symlink inside baseDir pointing outside baseDir
    const escapeSymlink = path.join(assetsDir, 'escape.png');
    fs.symlinkSync(outsideImg, escapeSymlink);

    // Symlink inside baseDir with .png name pointing to .env inside baseDir
    const nonImageSymlink = path.join(assetsDir, 'env-link.png');
    fs.symlinkSync(insideSecret, nonImageSymlink);

    const realInsideImg = fs.realpathSync(insideImg);

    // Valid in-tree image references resolve cleanly
    assert.equal(resolveLocalFile('assets/logo.png', baseDir), realInsideImg);
    assert.equal(resolveLocalFile('./assets/logo.png', baseDir), realInsideImg);
    assert.equal(resolveLocalFile('/assets/logo.png', baseDir), realInsideImg);
    assert.equal(resolveLocalFile('assets/logo.png?v=123', baseDir), realInsideImg);

    // Non-image files inside baseDir are rejected
    assert.equal(resolveLocalFile('.env', baseDir), null);
    assert.equal(resolveLocalFile('/.env', baseDir), null);

    // Path traversal escaping baseDir is rejected
    assert.equal(resolveLocalFile('../outside.png', baseDir), null);
    assert.equal(resolveLocalFile('../secret.txt', baseDir), null);

    // Raw absolute host paths outside baseDir are rejected
    assert.equal(resolveLocalFile(outsideImg, baseDir), null);
    assert.equal(resolveLocalFile('/etc/passwd', baseDir), null);

    // Symlinks escaping baseDir or targeting non-image files are rejected
    assert.equal(resolveLocalFile('assets/escape.png', baseDir), null);
    assert.equal(resolveLocalFile('assets/env-link.png', baseDir), null);
  } finally {
    fs.rmSync(outerDir, { recursive: true, force: true });
  }
});

test('inlineImages inlines valid local images and never base64-encodes host or non-image files', () => {
  const outerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stitch-inline-'));
  try {
    const baseDir = path.join(outerDir, 'app');
    fs.mkdirSync(path.join(baseDir, 'img'), { recursive: true });

    fs.writeFileSync(path.join(baseDir, 'img', 'ok.png'), Buffer.from('PNGDATA'));
    fs.writeFileSync(path.join(baseDir, '.env'), 'SECRET_TOKEN=do-not-leak');
    fs.writeFileSync(path.join(outerDir, 'outside.png'), Buffer.from('OUTSIDEDATA'));

    const inputHtml = [
      '<img src="/img/ok.png">',
      '<img src="/etc/passwd">',
      '<img src=".env">',
      '<img src="../outside.png">',
      `<img src="${path.join(outerDir, 'outside.png')}">`,
      '<div style="background: url(\'../outside.png\')"></div>',
      '<div style="background: url(\'.env\')"></div>',
      '<div style="background: url(\'img/ok.png\')"></div>',
    ].join('\n');

    const { html, stats } = inlineImages(inputHtml, baseDir, 5 * 1024 * 1024, false);

    assert.equal(stats.srcInlined, 1);
    assert.equal(stats.urlInlined, 1);
    assert.match(html, /src="data:image\/png;base64,/);
    assert.match(html, /url\('data:image\/png;base64,/);
    assert.doesNotMatch(html, /application\/octet-stream/);
    assert.doesNotMatch(html, new RegExp(Buffer.from('SECRET_TOKEN=do-not-leak').toString('base64')));
    assert.doesNotMatch(html, new RegExp(Buffer.from('OUTSIDEDATA').toString('base64')));
    // Rejected references remain un-inlined
    assert.ok(html.includes('src="/etc/passwd"'));
    assert.ok(html.includes('src=".env"'));
    assert.ok(html.includes('src="../outside.png"'));
  } finally {
    fs.rmSync(outerDir, { recursive: true, force: true });
  }
});

test('inlineImages does not rewrite hyphenated attributes like data-src or data-href', () => {
  const outerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stitch-inline-attrs-'));
  try {
    const baseDir = path.join(outerDir, 'app');
    fs.mkdirSync(path.join(baseDir, 'img'), { recursive: true });
    fs.writeFileSync(path.join(baseDir, 'img', 'ok.png'), Buffer.from('PNGDATA'));

    const inputHtml = [
      '<img data-src="img/ok.png" src="img/ok.png">',
      '<video data-poster="img/ok.png" poster="img/ok.png"></video>',
      '<object custom-data="img/ok.png" data="img/ok.png"></object>',
      '<svg><image data-href="img/ok.png" href="img/ok.png" custom-xlink:href="img/ok.png" xlink:href="img/ok.png"/></svg>',
    ].join('\n');

    const { html, stats } = inlineImages(inputHtml, baseDir, 5 * 1024 * 1024, false);

    assert.equal(stats.srcInlined, 5);
    assert.ok(html.includes('data-src="img/ok.png"'));
    assert.ok(html.includes('data-poster="img/ok.png"'));
    assert.ok(html.includes('custom-data="img/ok.png"'));
    assert.ok(html.includes('data-href="img/ok.png"'));
    assert.ok(html.includes('custom-xlink:href="img/ok.png"'));
    assert.match(html, /\ssrc="data:image\/png;base64,/);
    assert.match(html, /\sposter="data:image\/png;base64,/);
    assert.match(html, /\sdata="data:image\/png;base64,/);
    assert.match(html, /\shref="data:image\/png;base64,/);
    assert.match(html, /\sxlink:href="data:image\/png;base64,/);
  } finally {
    fs.rmSync(outerDir, { recursive: true, force: true });
  }
});
