import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, test } from 'vitest';
import { addAttempt, loadLog, loadMeta, replaceAll, saveMeta } from './db';
import { BackupError, exportBackup, parseBackup } from './backup';
import type { Attempt } from '../rules/types';

const a = (wordId: string, at = 1): Attempt => ({
  at, day: '2026-12-22', wordId, mission: 'klankspringen', correct: true, judge: 'app', kind: 'monster',
});

beforeEach(() => replaceAll({ name: '', introSeen: false }, []));

describe('store', () => {
  test('attempts keep insertion order', async () => {
    await addAttempt(a('maan', 5));
    await addAttempt(a('man', 1));
    expect((await loadLog()).map((t) => t.wordId)).toEqual(['maan', 'man']);
  });

  test('meta defaults and saves', async () => {
    expect(await loadMeta()).toEqual({ name: '', introSeen: false });
    await saveMeta({ name: 'Sam', introSeen: true });
    expect(await loadMeta()).toEqual({ name: 'Sam', introSeen: true });
  });

  test('export then replaceAll restores exactly', async () => {
    await saveMeta({ name: 'Sam', introSeen: true });
    await addAttempt(a('maan'));
    const text = await exportBackup();
    await replaceAll({ name: '', introSeen: false }, []);
    const { meta, attempts } = parseBackup(text);
    await replaceAll(meta, attempts);
    expect(await loadMeta()).toEqual({ name: 'Sam', introSeen: true });
    expect(await loadLog()).toEqual([a('maan')]);
  });
});

describe('parseBackup', () => {
  const good = { app: 'woordagent', version: 1, meta: { name: 'Sam', introSeen: true }, attempts: [a('maan')] };

  test.each([
    ['not JSON', 'hallo'],
    ['another app', JSON.stringify({ ...good, app: 'x' })],
    ['a newer version', JSON.stringify({ ...good, version: 2 })],
    ['attempts not a list', JSON.stringify({ ...good, attempts: {} })],
    ['an attempt without wordId', JSON.stringify({ ...good, attempts: [{ ...a('maan'), wordId: undefined }] })],
    ['an attempt with a bad day', JSON.stringify({ ...good, attempts: [{ ...a('maan'), day: 'gisteren' }] })],
    ['no meta', JSON.stringify({ ...good, meta: null })],
    ['null', 'null'],
  ])('rejects %s', (_, text) => {
    expect(() => parseBackup(text)).toThrow(BackupError);
  });

  test('a rejected import leaves the log unchanged', async () => {
    await addAttempt(a('maan'));
    expect(() => parseBackup('kapot')).toThrow(BackupError);
    expect(await loadLog()).toHaveLength(1);
  });
});
