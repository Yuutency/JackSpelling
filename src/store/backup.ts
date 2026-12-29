import {
  getRecording, listRecordings, loadDrawings, loadLog, loadMeta, loadWords, type BackupData, type Meta,
} from './db';
import type { Attempt, CustomWord, Drawing } from '../rules/types';
import { version as APP_VERSION } from '../../package.json';

export class BackupError extends Error {}

export const BACKUP_AFTER_DAYS = 5;

export function needsBackup(meta: Meta, log: Attempt[]): boolean {
  const since = meta.lastExport ?? '';
  return new Set(log.filter((t) => t.day > since).map((t) => t.day)).size >= BACKUP_AFTER_DAYS;
}

async function encode(blob: Blob): Promise<{ type: string; data: string }> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { type: blob.type, data: btoa(binary) };
}

const decode = (type: string, data: string) =>
  new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type });

export async function exportBackup(): Promise<string> {
  const recordings = [];
  for (const text of await listRecordings()) recordings.push({ text, ...(await encode((await getRecording(text))!)) });
  const drawings = [];
  for (const d of await loadDrawings()) drawings.push({ ...d, png: await encode(d.png) });
  return JSON.stringify({
    app: 'woordagent',
    version: 2,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    meta: await loadMeta(),
    attempts: await loadLog(),
    words: await loadWords(),
    recordings,
    drawings,
  });
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const isDay = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isBase64 = (v: unknown) => typeof v === 'string' && v.length % 4 === 0 && /^[A-Za-z0-9+/]*={0,2}$/.test(v);
const isFile = (v: unknown) => isObject(v) && typeof v.type === 'string' && isBase64(v.data);

function isWord(v: unknown): v is CustomWord {
  return (
    isObject(v) && typeof v.id === 'string' && typeof v.text === 'string' && typeof v.addedAt === 'number' &&
    (v.answer === undefined ||
      ((v.answer === 'lang' || v.answer === 'kort') && Array.isArray(v.vowel) && v.vowel.length === 2))
  );
}

function isAttempt(v: unknown): v is Attempt {
  return (
    isObject(v) &&
    typeof v.at === 'number' &&
    typeof v.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.day) &&
    typeof v.wordId === 'string' &&
    ['klankspringen', 'schrijven', 'leesrecord', 'reeks'].includes(v.mission as string) &&
    typeof v.correct === 'boolean' &&
    ['app', 'self', 'papa'].includes(v.judge as string) &&
    ['monster', 'oefen', 'extra'].includes(v.kind as string)
  );
}

export function parseBackup(text: string): BackupData {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('Dit bestand kan niet gelezen worden.');
  }
  if (!isObject(data) || data.app !== 'woordagent') {
    throw new BackupError('Dit is geen back-up van Woordagent.');
  }
  try {
    return read(data);
  } catch (e) {
    // from a newer app: say so instead of calling the file damaged
    const made = data.appVersion;
    if (typeof made === 'string' && newer(made, APP_VERSION)) {
      throw new BackupError(`Deze back-up komt van versie ${made} en deze app is versie ${APP_VERSION}. Laad eerst de nieuwe versie.`);
    }
    throw e;
  }
}

function newer(a: string, b: string): boolean {
  return a.localeCompare(b, undefined, { numeric: true }) > 0;
}

function read(data: Record<string, unknown>): BackupData {
  if (data.version !== 1 && data.version !== 2) {
    throw new BackupError('Deze back-up komt van een andere versie van de app.');
  }
  const { meta, attempts } = data;
  if (
    !isObject(meta) || typeof meta.name !== 'string' || typeof meta.introSeen !== 'boolean' ||
    !Array.isArray(attempts) || !attempts.every(isAttempt)
  ) {
    throw new BackupError('Deze back-up is beschadigd.');
  }
  const { words = [], recordings = [], drawings = [] } = data.version === 1 ? {} : data;
  if (
    !Array.isArray(words) || !words.every(isWord) ||
    !Array.isArray(recordings) || !recordings.every((r) => isObject(r) && typeof r.text === 'string' && isFile(r)) ||
    !Array.isArray(drawings) || !drawings.every((d) =>
      isObject(d) && typeof d.id === 'string' && typeof d.wordId === 'string' && typeof d.at === 'number' &&
      typeof d.reviewed === 'boolean' && isDay(d.day) && isFile(d.png))
  ) {
    throw new BackupError('Deze back-up is beschadigd.');
  }
  return {
    meta: meta as unknown as Meta,
    attempts,
    words,
    recordings: recordings.map((r) => ({ text: r.text as string, blob: decode(r.type as string, r.data as string) })),
    drawings: drawings.map((d) => {
      const png = d.png as { type: string; data: string };
      return { ...(d as unknown as Drawing), png: decode(png.type, png.data) };
    }),
  };
}
