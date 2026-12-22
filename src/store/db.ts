import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Attempt } from '../rules/types';

export interface Meta {
  name: string;
  introSeen: boolean;
  lastExport?: string;
}

interface Schema extends DBSchema {
  attempts: { key: number; value: Attempt };
  meta: { key: string; value: Meta };
}

const DEFAULT_META: Meta = { name: '', introSeen: false };
let db: Promise<IDBPDatabase<Schema>> | undefined;

function open() {
  db ??= openDB<Schema>('woordagent', 1, {
    upgrade(d) {
      d.createObjectStore('attempts', { autoIncrement: true });
      d.createObjectStore('meta');
    },
  });
  return db;
}

export async function loadLog(): Promise<Attempt[]> {
  return (await open()).getAll('attempts');
}

export async function addAttempt(a: Attempt): Promise<void> {
  await (await open()).add('attempts', a);
}

export async function loadMeta(): Promise<Meta> {
  return (await (await open()).get('meta', 'meta')) ?? { ...DEFAULT_META };
}

export async function saveMeta(m: Meta): Promise<void> {
  await (await open()).put('meta', m, 'meta');
}

export async function replaceAll(meta: Meta, log: Attempt[]): Promise<void> {
  const tx = (await open()).transaction(['attempts', 'meta'], 'readwrite');
  const attempts = tx.objectStore('attempts');
  await attempts.clear();
  for (const a of log) await attempts.add(a);
  await tx.objectStore('meta').put(meta, 'meta');
  await tx.done;
}
