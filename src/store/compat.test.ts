// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { expect, test } from 'vitest';
import pkg from '../../package.json';
import versies from '../../versies.json';
import { replay } from '../rules/progress';
import { exportBackup, parseBackup } from './backup';
import { loadLog, loadMeta, replaceAll } from './db';

// one backup as each released version wrote it; never edit these, only add
const OLD = import.meta.glob<string>('./backups/*.json', { eager: true, query: '?raw', import: 'default' });
const versionOf = (path: string) => path.match(/([\d.]+)\.json$/)![1];
/** versions whose backups are deliberately no longer read, see versies.json */
const DROPPED = new Set((versies as { leestNietMeer?: string[] }[]).flatMap((v) => v.leestNietMeer ?? []));

const POINTS: Record<string, number> = { '0.1.0': 8, '0.2.0': 9, '0.3.0': 39, '0.4.0': 54 };

test('there is an old backup to test with', () => {
  expect(Object.keys(OLD).length).toBeGreaterThanOrEqual(4);
});

for (const [path, text] of Object.entries(OLD)) {
  const version = versionOf(path);
  if (DROPPED.has(version)) {
    test(`a backup of version ${version} is refused with a message`, () => {
      expect(() => parseBackup(text)).toThrow(/back-up/i);
    });
    continue;
  }
  test(`a backup of version ${version} can still be restored with the same points`, async () => {
    const data = parseBackup(text);
    await replaceAll(data);
    expect((await loadMeta()).name).toBe('Sam');
    const log = await loadLog();
    expect(log).toEqual(JSON.parse(text).attempts);
    expect(replay(log).points).toBe(POINTS[version]);
    // and it survives the next export
    expect(parseBackup(await exportBackup()).attempts).toEqual(log);
  });
}

test('a backup says which version of the app made it', async () => {
  expect(JSON.parse(await exportBackup()).appVersion).toBe(pkg.version);
});

test('a backup of a newer app that cannot be read names that version', () => {
  const newer = JSON.stringify({ app: 'woordagent', version: 99, appVersion: '9.0.0' });
  expect(() => parseBackup(newer)).toThrow(`Deze back-up komt van versie 9.0.0 en deze app is versie ${pkg.version}. Laad eerst de nieuwe versie.`);
});
