import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { codeHash, newer, ROOT } from './code.mjs';

const json = (file) => JSON.parse(readFileSync(new URL(file, ROOT), 'utf8'));

test('package.json and versies.json name the same version', () => {
  expect(json('package.json').version).toBe(json('versies.json')[0].versie);
});

test('every version is higher than the one before it', () => {
  const list = json('versies.json').map((v) => v.versie);
  for (let i = 0; i + 1 < list.length; i++) expect(newer(list[i], list[i + 1])).toBe(true);
});

test('no change to the app without a new version number', () => {
  expect(codeHash(), 'De app is gewijzigd. Draai: npm run versie -- "wat er veranderde"').toBe(json('versies.json')[0].code);
});
