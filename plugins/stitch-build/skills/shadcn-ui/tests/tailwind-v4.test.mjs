import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const verifier = fileURLToPath(new URL('../scripts/verify-setup.sh', import.meta.url));

function fixture({
  legacy = false,
  legacyConfig = 'tailwind.config.js',
  configuredPath = legacy ? legacyConfig : '',
  cssPath = 'src/index.css',
  css,
  utilsPath = 'src/lib/utils.ts',
  utilsCode = 'export function cn(...args) { return args; }',
  configPath = 'tsconfig.json',
} = {}) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'stitch-tailwind-'));
  const write = (name, contents) => { mkdirSync(path.dirname(path.join(directory, name)), { recursive: true }); writeFileSync(path.join(directory, name), contents); };
  write('components.json', JSON.stringify({ tailwind: { config: configuredPath, css: cssPath, cssVariables: true } }));
  write('package.json', JSON.stringify({ dependencies: { react: '^19.0.0', tailwindcss: legacy ? '^3.4.0' : '^4.0.0' } }));
  write(cssPath, css ?? (legacy ? '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n:root { --primary: red; }' : '@import "tailwindcss";\n@theme { --color-primary: red; }'));
  write(utilsPath, utilsCode);
  write(configPath, '{"compilerOptions":{"paths":{"@/*":["./src/*"]}}}');
  mkdirSync(path.join(directory, 'src/components/ui'), { recursive: true });
  if (legacy) write(legacyConfig, 'export default {}');
  try { return spawnSync('bash', [verifier], { cwd: directory, encoding: 'utf8' }); }
  finally { rmSync(directory, { recursive: true, force: true }); }
}

test('accepts Tailwind v4 CSS-first setup without a config file', () => {
  const result = fixture();
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.doesNotMatch(result.stdout, /Tailwind directives missing|Tailwind config\.js not found/);
});

test('uses the CSS file configured by shadcn rather than assuming src/index.css', () => {
  const result = fixture({ cssPath: 'styles/theme.css' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.doesNotMatch(result.stdout, /Global CSS file not found|Tailwind directives missing/);
});

test('keeps supporting Tailwind v3 configuration and directives', () => {
  const result = fixture({ legacy: true });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.doesNotMatch(result.stdout, /Tailwind directives missing|Global CSS file not found/);
});

test('uses the Tailwind v3 config path from components.json', () => {
  const result = fixture({ legacy: true, legacyConfig: 'config/tailwind.config.js' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /Tailwind config found/);
});

test('does not substitute a root config for a missing configured path', () => {
  const result = fixture({ legacy: true, configuredPath: 'config/missing.js' });
  assert.equal(result.status, 1, result.stdout + result.stderr);
});

test('still discovers a root config when no config path is specified', () => {
  const result = fixture({ legacy: true, configuredPath: '' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /Tailwind config found/);
});

for (const legacyConfig of ['tailwind.config.cjs', 'tailwind.config.mjs']) {
  test(`recognizes a Tailwind v3 ${legacyConfig}`, () => {
    const result = fixture({ legacy: true, legacyConfig });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /Tailwind config found/);
  });
}

test('accepts the single-quoted v4 import form', () => {
  const result = fixture({ css: "@import 'tailwindcss';\n@theme { --color-primary: red; }" });
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test('does not treat a commented-out import as a Tailwind installation', () => {
  const result = fixture({ css: '/* @import "tailwindcss"; */\n:root { --primary: red; }' });
  assert.equal(result.status, 1, result.stdout + result.stderr);
});

test('accepts arrow function export const cn in utils.ts', () => {
  const result = fixture({ utilsCode: 'import { clsx } from "clsx"; export const cn = (...inputs) => clsx(inputs);' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /cn\(\) utility function present/);
  assert.doesNotMatch(result.stdout, /cn\(\) utility function missing/);
});

test('accepts JavaScript setup with jsconfig.json and utils.js', () => {
  const result = fixture({
    utilsPath: 'src/lib/utils.js',
    utilsCode: 'export const cn = (...args) => args;',
    configPath: 'jsconfig.json',
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /Path aliases configured in jsconfig\.json/);
  assert.match(result.stdout, /src\/lib\/utils\.js exists/);
  assert.match(result.stdout, /cn\(\) utility function present/);
  assert.doesNotMatch(result.stdout, /lib\/utils not found|cn\(\) utility function missing/);
});
