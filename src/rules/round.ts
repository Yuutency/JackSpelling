import { daysBetween, GAP_DAYS, replay, type Monster } from './progress';
import type { Attempt, Kind, Word } from './types';

export interface Item {
  word: Word;
  kind: Kind;
  /** read aloud before answering */
  spoken: boolean;
}

export const ROUND_SIZE = 10;
export const NEW_PER_DAY = 2;

function shuffle<T>(list: T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const spoken = (m: Monster | undefined) => !m || m.step < 3;

const isDue = (m: Monster, today: string) =>
  m.lastWrong || (m.step < 4 && daysBetween(m.stepDay, today) >= GAP_DAYS[m.step as 1 | 2 | 3]);

export function planRound(words: Word[], log: Attempt[], today: string, random = Math.random): Item[] {
  const { monsters } = replay(log);
  const counted = log.filter((t) => t.kind !== 'extra');
  const todayCounted = counted.filter((t) => t.day === today);
  const size = Math.max(0, ROUND_SIZE - todayCounted.length);
  const done = new Set(todayCounted.map((t) => t.wordId));
  const scoutedToday = new Set(
    todayCounted
      .filter((t) => t.kind === 'monster' && !counted.some((o) => o.wordId === t.wordId && o.kind === 'monster' && o.day !== today))
      .map((t) => t.wordId),
  ).size;

  const open = words.filter((w) => !done.has(w.id));
  const unscouted = shuffle(open.filter((w) => !monsters.has(w.id)), random);
  const fresh = unscouted.slice(0, Math.max(0, NEW_PER_DAY - scoutedToday));
  const due = open
    .filter((w) => monsters.has(w.id) && isDue(monsters.get(w.id)!, today))
    .sort((x, y) => {
      const a = monsters.get(x.id)!;
      const b = monsters.get(y.id)!;
      return Number(b.lastWrong) - Number(a.lastWrong) || a.stepDay.localeCompare(b.stepDay);
    });
  const rest = shuffle(open.filter((w) => monsters.has(w.id) && !due.includes(w)), random);

  const item = (word: Word, kind: Kind): Item => ({ word, kind, spoken: spoken(monsters.get(word.id)) });
  const picked = [
    ...fresh.map((w) => item(w, 'monster')),
    ...due.map((w) => item(w, 'monster')),
    ...unscouted.slice(fresh.length).map((w) => item(w, 'oefen')),
    ...rest.map((w) => item(w, 'oefen')),
  ].slice(0, size);
  return shuffle(picked, random);
}

export function extraRound(words: Word[], log: Attempt[], today: string, random = Math.random): Item[] {
  const { monsters } = replay(log);
  const ids = new Set(log.filter((t) => t.day === today).map((t) => t.wordId));
  return shuffle(words.filter((w) => ids.has(w.id)), random)
    .slice(0, ROUND_SIZE)
    .map((word) => ({ word, kind: 'extra' as const, spoken: spoken(monsters.get(word.id)) }));
}
