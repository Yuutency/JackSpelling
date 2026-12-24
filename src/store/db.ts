import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Run } from '../rules/series';
import type { Attempt, CustomWord, Drawing, Series } from '../rules/types';

export interface Meta {
  name: string;
  introSeen: boolean;
  lastExport?: string;
  /** last rank he saw the celebration for */
  celebrated?: string;
  /** the latest run of each series, so he can go on with it */
  runs?: Partial<Record<Series, Run>>;
}

export interface Recording {
  text: string;
  blob: Blob;
}

export interface BackupData {
  meta: Meta;
  attempts: Attempt[];
  words: CustomWord[];
  recordings: Recording[];
  drawings: Drawing[];
}

// bytes instead of Blob: every browser can store and copy them the same way
interface Bytes { type: string; bytes: ArrayBuffer }
type StoredDrawing = Omit<Drawing, 'png'> & { png: Bytes };

interface Schema extends DBSchema {
  attempts: { key: number; value: Attempt };
  meta: { key: string; value: Meta };
  words: { key: string; value: CustomWord };
  recordings: { key: string; value: Bytes };
  drawings: { key: string; value: StoredDrawing };
}

export const KEEP_REVIEWED = 100;
/** another open copy of the app holds the database: it has to be closed */
export const DB_BLOCKED = 'woordagent-db-blocked';
export const emptyData = (): BackupData => ({ meta: { name: '', introSeen: false }, attempts: [], words: [], recordings: [], drawings: [] });

let db: Promise<IDBPDatabase<Schema>> | undefined;
const blocked = () => globalThis.dispatchEvent?.(new Event(DB_BLOCKED));

function open() {
  db ??= openDB<Schema>('woordagent', 2, {
    upgrade(d, from) {
      if (from < 1) {
        d.createObjectStore('attempts', { autoIncrement: true });
        d.createObjectStore('meta');
      }
      d.createObjectStore('words', { keyPath: 'id' });
      d.createObjectStore('recordings');
      d.createObjectStore('drawings', { keyPath: 'id' });
    },
    blocked,
    blocking(_current, _next, event) {
      (event.target as IDBDatabase).close();
      blocked();
    },
  });
  return db;
}

async function toBytes(blob: Blob): Promise<Bytes> {
  const bytes = blob.arrayBuffer
    ? await blob.arrayBuffer()
    : await new Promise<ArrayBuffer>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(blob);
      });
  return { type: blob.type, bytes };
}
const toBlob = (b: Bytes) => new Blob([b.bytes], { type: b.type });

export async function loadLog(): Promise<Attempt[]> {
  return (await open()).getAll('attempts');
}

export async function addAttempt(a: Attempt): Promise<void> {
  await (await open()).add('attempts', a);
}

export async function loadMeta(): Promise<Meta> {
  return (await (await open()).get('meta', 'meta')) ?? emptyData().meta;
}

export async function saveMeta(m: Meta): Promise<void> {
  await (await open()).put('meta', m, 'meta');
}

export async function loadWords(): Promise<CustomWord[]> {
  return (await (await open()).getAll('words')).sort((a, b) => a.addedAt - b.addedAt);
}

export async function saveWord(w: CustomWord): Promise<void> {
  await (await open()).put('words', w);
}

export async function deleteWord(id: string): Promise<void> {
  await (await open()).delete('words', id);
}

export async function getRecording(text: string): Promise<Blob | undefined> {
  const found = await (await open()).get('recordings', text);
  return found && toBlob(found);
}

export async function saveRecording(text: string, blob: Blob): Promise<void> {
  const value = await toBytes(blob);
  await (await open()).put('recordings', value, text);
}

export async function deleteRecording(text: string): Promise<void> {
  await (await open()).delete('recordings', text);
}

export async function listRecordings(): Promise<string[]> {
  return (await open()).getAllKeys('recordings');
}

export async function addDrawing(d: Drawing): Promise<void> {
  const png = await toBytes(d.png);
  await (await open()).put('drawings', { ...d, png });
}

export async function loadDrawings(): Promise<Drawing[]> {
  const all = await (await open()).getAll('drawings');
  return all.sort((a, b) => a.at - b.at).map((d) => ({ ...d, png: toBlob(d.png) }));
}

export async function markReviewed(id: string): Promise<void> {
  const tx = (await open()).transaction('drawings', 'readwrite');
  const found = await tx.store.get(id);
  if (found) await tx.store.put({ ...found, reviewed: true });
  const reviewed = (await tx.store.getAll()).filter((d) => d.reviewed).sort((a, b) => a.at - b.at);
  for (const old of reviewed.slice(0, -KEEP_REVIEWED)) await tx.store.delete(old.id);
  await tx.done;
}

export async function replaceAll(data: BackupData): Promise<void> {
  // convert first: a transaction closes when it waits for anything else
  const recordings = await Promise.all(data.recordings.map(async (r) => [r.text, await toBytes(r.blob)] as const));
  const drawings = await Promise.all(data.drawings.map(async (d) => ({ ...d, png: await toBytes(d.png) })));
  const stores = ['attempts', 'meta', 'words', 'recordings', 'drawings'] as const;
  const tx = (await open()).transaction([...stores], 'readwrite');
  try {
    for (const name of stores) await tx.objectStore(name).clear();
    for (const a of data.attempts) await tx.objectStore('attempts').add(a);
    await tx.objectStore('meta').put(data.meta, 'meta');
    for (const w of data.words) await tx.objectStore('words').put(w);
    for (const [text, value] of recordings) await tx.objectStore('recordings').put(value, text);
    for (const d of drawings) await tx.objectStore('drawings').put(d);
    await tx.done;
  } catch (e) {
    // without this the clears would still be committed
    tx.done.catch(() => {});
    try { tx.abort(); } catch { /* already finished */ }
    throw e;
  }
}
