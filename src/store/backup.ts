import { loadLog, loadMeta, type Meta } from './db';
import type { Attempt } from '../rules/types';

export class BackupError extends Error {}

export const BACKUP_AFTER_DAYS = 5;

export function needsBackup(meta: Meta, log: Attempt[]): boolean {
  const since = meta.lastExport ?? '';
  return new Set(log.filter((t) => t.day > since).map((t) => t.day)).size >= BACKUP_AFTER_DAYS;
}

export async function exportBackup(): Promise<string> {
  return JSON.stringify({
    app: 'woordagent',
    version: 1,
    exportedAt: new Date().toISOString(),
    meta: await loadMeta(),
    attempts: await loadLog(),
  });
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

function isAttempt(v: unknown): v is Attempt {
  return (
    isObject(v) &&
    typeof v.at === 'number' &&
    typeof v.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.day) &&
    typeof v.wordId === 'string' &&
    ['klankspringen', 'schrijven', 'leesrecord'].includes(v.mission as string) &&
    typeof v.correct === 'boolean' &&
    ['app', 'self', 'papa'].includes(v.judge as string) &&
    ['monster', 'oefen', 'extra'].includes(v.kind as string)
  );
}

export function parseBackup(text: string): { meta: Meta; attempts: Attempt[] } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('Dit bestand kan niet gelezen worden.');
  }
  if (!isObject(data) || data.app !== 'woordagent') {
    throw new BackupError('Dit is geen back-up van Woordagent.');
  }
  if (data.version !== 1) {
    throw new BackupError('Deze back-up komt van een andere versie van de app.');
  }
  const { meta, attempts } = data;
  if (
    !isObject(meta) || typeof meta.name !== 'string' || typeof meta.introSeen !== 'boolean' ||
    !Array.isArray(attempts) || !attempts.every(isAttempt)
  ) {
    throw new BackupError('Deze back-up is beschadigd.');
  }
  return { meta: meta as unknown as Meta, attempts };
}
