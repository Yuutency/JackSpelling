import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { openDB } from 'idb';
import {
  addAttempt, addDrawing, deleteWord, getRecording, listRecordings, loadDrawings, loadLog, loadMeta, loadWords,
  markReviewed, replaceAll, saveMeta, saveRecording, saveWord, emptyData,
} from './db';
import { BackupError, exportBackup, parseBackup } from './backup';
import type { Attempt } from '../rules/types';

const a = (wordId: string, at = 1): Attempt => ({
  at, day: '2026-12-22', wordId, mission: 'klankspringen', correct: true, judge: 'app', kind: 'monster',
});

beforeEach(() => replaceAll(emptyData()));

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
    await replaceAll(emptyData());
    await replaceAll(parseBackup(text));
    expect(await loadMeta()).toEqual({ name: 'Sam', introSeen: true });
    expect(await loadLog()).toEqual([a('maan')]);
  });
});

describe('parseBackup', () => {
  const good = { app: 'woordagent', version: 1, meta: { name: 'Sam', introSeen: true }, attempts: [a('maan')] };

  test.each([
    ['not JSON', 'hallo'],
    ['another app', JSON.stringify({ ...good, app: 'x' })],
    ['a newer version', JSON.stringify({ ...good, version: 3 })],
    ['a damaged recording', JSON.stringify({ ...good, version: 2, words: [], drawings: [], recordings: [{ text: 'maan', type: 'audio/webm', data: '***' }] })],
    ['a damaged drawing', JSON.stringify({ ...good, version: 2, words: [], recordings: [], drawings: [{ id: 'd1' }] })],
    ['a damaged word', JSON.stringify({ ...good, version: 2, recordings: [], drawings: [], words: [{ id: 'x' }] })],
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

const drawing = (id: string, reviewed = false, at = 1) => ({
  id, wordId: 'maan', day: '2026-12-22', at, png: new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }), reviewed,
});
const bytes = async (b: Blob) => [...new Uint8Array(await b.arrayBuffer())];

describe('words, voice and writing', () => {
  test('words can be saved and deleted', async () => {
    await saveWord({ id: 'fiets', text: 'fiets', addedAt: 1 });
    expect(await loadWords()).toEqual([{ id: 'fiets', text: 'fiets', addedAt: 1 }]);
    await deleteWord('fiets');
    expect(await loadWords()).toEqual([]);
  });

  test('backup 2 round-trips words, recordings and drawings', async () => {
    await saveWord({ id: 'boom', text: 'boom', answer: 'lang', vowel: [1, 3], addedAt: 1 });
    await saveRecording('boom', new Blob([new Uint8Array([1, 2, 255])], { type: 'audio/webm' }));
    await addDrawing(drawing('d1'));
    const text = await exportBackup();
    await replaceAll(emptyData());
    expect(await listRecordings()).toEqual([]);
    await replaceAll(parseBackup(text));
    expect(await loadWords()).toHaveLength(1);
    const sound = (await getRecording('boom'))!;
    expect(sound.type).toBe('audio/webm');
    expect(await bytes(sound)).toEqual([1, 2, 255]);
    const [d] = await loadDrawings();
    expect(d).toMatchObject({ id: 'd1', reviewed: false });
    expect(await bytes(d.png)).toEqual([137, 80, 78, 71]);
  });

  test('backup 1 still imports, with empty lists', () => {
    const data = parseBackup(JSON.stringify({ app: 'woordagent', version: 1, meta: { name: 'Sam', introSeen: true }, attempts: [] }));
    expect(data).toMatchObject({ words: [], recordings: [], drawings: [] });
  });

  test('wipe also removes words, recordings and drawings', async () => {
    await saveWord({ id: 'fiets', text: 'fiets', addedAt: 1 });
    await saveRecording('fiets', new Blob(['x']));
    await addDrawing(drawing('d1'));
    await replaceAll(emptyData());
    expect([await loadWords(), await listRecordings(), await loadDrawings()]).toEqual([[], [], []]);
  });

  test('keeps at most 100 reviewed drawings, the oldest go first', async () => {
    for (let i = 0; i < 101; i++) await addDrawing(drawing(`d${i}`, false, i));
    for (let i = 0; i < 101; i++) await markReviewed(`d${i}`);
    const left = await loadDrawings();
    expect(left).toHaveLength(100);
    expect(left.some((d) => d.id === 'd0')).toBe(false);
  });
});

test('upgrade from version 1 keeps attempts and meta', async () => {
  vi.resetModules();
  globalThis.indexedDB = new IDBFactory();
  const old = await openDB('woordagent', 1, {
    upgrade(d) {
      d.createObjectStore('attempts', { autoIncrement: true });
      d.createObjectStore('meta');
    },
  });
  await old.add('attempts', a('maan'));
  await old.put('meta', { name: 'Sam', introSeen: true }, 'meta');
  old.close();
  const fresh = await import('./db');
  expect(await fresh.loadLog()).toEqual([a('maan')]);
  expect(await fresh.loadMeta()).toEqual({ name: 'Sam', introSeen: true });
  expect(await fresh.loadWords()).toEqual([]);
});

test('a replace that fails halfway keeps everything', async () => {
  const fresh = await import('./db');
  await fresh.replaceAll(fresh.emptyData());
  await fresh.addAttempt(a('maan'));
  await expect(fresh.replaceAll({ ...fresh.emptyData(), words: [{ text: 'x' } as never] })).rejects.toThrow();
  expect(await fresh.loadLog()).toHaveLength(1);
});
