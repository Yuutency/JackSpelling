import { daysBetween, GAP_DAYS, replay, type Monster } from './progress';
import type { Attempt, CustomWord, Kind, Word } from './types';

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

export const WRITING_SIZE = 3;

/** built-in words plus pasted ones; a pasted word that is built in stays one word */
export function allWords(builtIn: Word[], custom: CustomWord[]): Word[] {
  const byId = new Map(builtIn.map((w) => [w.id, w]));
  for (const c of custom) {
    const own = c.answer && c.vowel ? { answer: c.answer, vowel: c.vowel, rule: 'klankLengte' as const } : undefined;
    const known = byId.get(c.id);
    byId.set(c.id, known ? { ...known, ...own, custom: true } : { id: c.id, text: c.text, rule: 'schrijven', ...own, custom: true });
  }
  return [...byId.values()];
}

/** attempts that fill a day: extra rounds and papa's reviews do not */
const countedOf = (log: Attempt[]) => log.filter((t) => t.kind !== 'extra' && t.judge !== 'papa');

/** words that became a monster today, in any mission */
function scoutedOn(log: Attempt[], today: string): Set<string> {
  const first = new Map<string, string>();
  for (const t of countedOf(log)) if (t.kind === 'monster' && !first.has(t.wordId)) first.set(t.wordId, t.day);
  return new Set([...first].filter(([, day]) => day === today).map(([id]) => id));
}

const ownFirst = (words: Word[]) => [...words].sort((a, b) => Number(!!b.custom) - Number(!!a.custom));

const byUrgency = (monsters: Map<string, Monster>) => (x: Word, y: Word) => {
  const a = monsters.get(x.id)!;
  const b = monsters.get(y.id)!;
  return Number(b.lastWrong) - Number(a.lastWrong) || a.stepDay.localeCompare(b.stepDay);
};

export function planRound(words: Word[], log: Attempt[], today: string, random = Math.random): Item[] {
  const { monsters } = replay(log);
  const todayCounted = countedOf(log).filter((t) => t.day === today && t.mission === 'klankspringen');
  const size = Math.max(0, ROUND_SIZE - todayCounted.length);
  const done = new Set(todayCounted.map((t) => t.wordId));
  const scouted = scoutedOn(log, today);
  // keep one new place for a pasted word that only the writing mission can scout
  const writingOnly = words.filter((w) => !w.answer);
  const reserved = writingOnly.some((w) => !monsters.has(w.id)) && !writingOnly.some((w) => scouted.has(w.id)) ? 1 : 0;

  const open = words.filter((w) => w.answer && !done.has(w.id));
  const unscouted = ownFirst(shuffle(open.filter((w) => !monsters.has(w.id)), random));
  const fresh = unscouted.slice(0, Math.max(0, NEW_PER_DAY - scouted.size - reserved));
  const due = open.filter((w) => monsters.has(w.id) && isDue(monsters.get(w.id)!, today)).sort(byUrgency(monsters));
  const rest = shuffle(open.filter((w) => monsters.has(w.id) && !due.includes(w)), random);

  const item = (word: Word, kind: Kind): Item => ({ word, kind, spoken: spoken(monsters.get(word.id)) });
  const picked = [
    ...fresh.map((w) => item(w, 'monster')),
    ...due.map((w) => item(w, 'monster')),
    ...shuffle(unscouted.slice(fresh.length), random).map((w) => item(w, 'oefen')),
    ...rest.map((w) => item(w, 'oefen')),
  ].slice(0, size);
  return shuffle(picked, random);
}

export function planWriting(words: Word[], log: Attempt[], today: string, random = Math.random): Item[] {
  const { monsters } = replay(log);
  const written = countedOf(log).filter((t) => t.day === today && t.mission === 'schrijven');
  const size = Math.max(0, WRITING_SIZE - written.length);
  const done = new Set(written.map((t) => t.wordId));
  let places = Math.max(0, NEW_PER_DAY - scoutedOn(log, today).size);

  const open = shuffle(words.filter((w) => !done.has(w.id)), random);
  const writable = (m: Monster) => m.lastWrong || (!m.waiting && isDue(m, today));
  const due = open.filter((w) => monsters.has(w.id) && writable(monsters.get(w.id)!)).sort(byUrgency(monsters));
  const fresh = open.filter((w) => w.custom && !monsters.has(w.id));
  // Klankspringen kept a new place for a pasted word without lang/kort: it must be used here
  const promised = places > 0 ? fresh.find((w) => !w.answer) : undefined;
  const rest = [
    // pasted words first: those without lang/kort have no other mission
    ...[...due, ...fresh].filter((w) => w.custom).sort((a, b) => Number(!!a.answer) - Number(!!b.answer)),
    ...due.filter((w) => !w.custom),
    ...open.filter((w) => !due.includes(w) && !fresh.includes(w)),
  ];
  const ordered = promised ? [promised, ...rest.filter((w) => w !== promised)] : rest;

  const items: Item[] = ordered.slice(0, size).map((word) => {
    let kind: Kind = due.includes(word) ? 'monster' : 'oefen';
    if (fresh.includes(word) && places > 0) {
      places -= 1;
      kind = 'monster';
    }
    return { word, kind, spoken: true };
  });
  return shuffle(items, random);
}

export function extraRound(words: Word[], log: Attempt[], today: string, random = Math.random): Item[] {
  const { monsters } = replay(log);
  const ids = new Set(log.filter((t) => t.day === today && t.judge !== 'papa' && t.mission !== 'reeks').map((t) => t.wordId));
  return shuffle(words.filter((w) => w.answer && ids.has(w.id)), random)
    .slice(0, ROUND_SIZE)
    .map((word) => ({ word, kind: 'extra' as const, spoken: spoken(monsters.get(word.id)) }));
}
