import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const validator = fileURLToPath(new URL('../scripts/validate.js', import.meta.url));

function validate(expression) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'stitch-classname-condition-'));
  try {
    const component = path.join(directory, 'Card.tsx');
    writeFileSync(component, `
      export interface CardProps { readonly color: string }
      export function Card({ color }: CardProps) {
        return <div className={${expression}} />;
      }
    `);
    return spawnSync(process.execPath, [validator, component], { encoding: 'utf8' });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

for (const expression of [
  'color === "#fff" ? "bg-brand" : "bg-muted"',
  'isWhite("#fff") ? "bg-brand" : "bg-muted"',
  '(color === "#fff") && "bg-brand"',
  'isWhite("#fff") && "bg-brand"',
  'cn({ "bg-brand": color === "#fff" })',
  'cn({ "bg-brand": isWhite("#fff") })',
  'clsx(["p-2", { "bg-muted": !palette.includes("#abc") }])',
  'classNames(color && { "text-brand": colors["#fff"] })',
  'color === "#fff" ? (isDark("#000") ? "bg-muted" : "bg-brand") : "bg-default"',
]) {
  test(`allows hex strings used only to choose theme classes: ${expression}`, () => {
    const result = validate(expression);
    assert.equal(result.status, 0, result.stdout + result.stderr);
  });
}

for (const expression of [
  'color === "#fff" ? "bg-brand" : "bg-[#123456]"',
  'isWhite("#fff") && "text-[#abcdef]"',
  'cn({ "bg-[#fff]": enabled })',
  'clsx({ ["text-[#abc]"]: enabled })',
  'cn(getClass({ active: "bg-[#abc]" }))',
  'cn({ active: "text-[#abc]" }.active)',
  '"bg-[#abc]" || "bg-brand"',
  '"bg-[" + "#abcdef" + "]"',
  'null ?? "bg-[#123456]"',
]) {
  test(`still rejects hex strings in resulting classes: ${expression}`, () => {
    const result = validate(expression);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /hardcoded hex/);
  });
}
