import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const validator = fileURLToPath(new URL('../scripts/validate.js', import.meta.url));

function validate(source) {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'stitch-native-props-type-'));
  try {
    const component = path.join(directory, 'Card.tsx');
    writeFileSync(component, source);
    return spawnSync(process.execPath, [validator, component], { encoding: 'utf8' });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test('accepts exported TypeScript type alias ending in Props', () => {
  const result = validate(`
    import { View, Text } from 'react-native';
    export type CardProps = { readonly title: string };
    export function Card({ title }: CardProps) {
      return <View><Text>{title}</Text></View>;
    }
  `);
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test('rejects unexported TypeScript type alias ending in Props', () => {
  const result = validate(`
    import { View, Text } from 'react-native';
    type CardProps = { readonly title: string };
    export function Card({ title }: CardProps) {
      return <View><Text>{title}</Text></View>;
    }
  `);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stderr, /not exported/);
});

test('rejects TypeScript type alias not ending in Props', () => {
  const result = validate(`
    import { View, Text } from 'react-native';
    export type CardConfig = { readonly title: string };
    export function Card({ title }: CardConfig) {
      return <View><Text>{title}</Text></View>;
    }
  `);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stderr, /Missing Props/);
});
