import { PAIRS, SERIES, type Rule, type SeriesName } from '../data/pairs';
import { WEETWOORDEN } from '../data/weetwoorden';
import type { Attempt } from './types';

export const CHOOSE_SIZE = 25;
export const RUN_SIZE = 30;
/** writing takes longer than choosing */
export const FLITS_SIZE = 15;
export const runSize = (series: SeriesName) => (series === 'flits' ? FLITS_SIZE : RUN_SIZE);
/** 8 out of 10 */
export const MIXED_AT = 24;
/** from this day a series scores once a day: its best run. Earlier runs keep every point. */
export const CAP_FROM = '2026-12-31';

/** one play of a series: the words are fixed, so he can stop and go on later */
export interface Run {
  id: number;
  words: string[];
  /** every word is written: no choosing */
  series?: 'flits';
}

export interface Step {
  wordId: string;
  mode: 'kies' | 'schrijf';
  /** asked again after a wrong choice: no points */
  repeat: boolean;
}

function draw(words: string[], count: number, random: () => number): string[] {
  const pool = [...words];
  return Array.from({ length: Math.min(count, pool.length) }, () => pool.splice(Math.floor(random() * pool.length), 1)[0]);
}

const pick = (rule: Rule, count: number, random: () => number) =>
  draw(PAIRS.filter((p) => p.rule === rule).map((p) => p.plural), count, random);

/** `own` are the words papa pasted: the Flitsmissie takes those first */
export function newRun(series: SeriesName, id: number, random = Math.random, own: string[] = []): Run {
  if (series === 'flits') {
    const first = draw(own, FLITS_SIZE, random);
    const rest = draw(WEETWOORDEN.filter((w) => !first.includes(w)), FLITS_SIZE - first.length, random);
    return { id, words: [...first, ...rest], series };
  }
  if (series !== 'gemengd') return { id, words: pick(series, RUN_SIZE, random) };
  const half = RUN_SIZE / 2;
  const mixed = [...pick('verenkelen', half, random), ...pick('verdubbelen', half, random)];
  const words: string[] = [];
  // maan/man share no plural, so the two halves can never collide
  while (mixed.length) words.push(mixed.splice(Math.floor(random() * mixed.length), 1)[0]);
  return { id, words };
}

const answersOf = (run: Run, log: Attempt[]) =>
  log.filter((t) => t.mission === 'reeks' && t.run === run.id && t.judge !== 'papa');

/** every question of this run in order, and how many are answered */
export function runSteps(run: Run, log: Attempt[]): { steps: Step[]; done: number; right: number } {
  const answers = answersOf(run, log);
  const first = answers.filter((t) => t.kind !== 'extra');
  const wrong = new Set(first.filter((t) => !t.correct).map((t) => t.wordId));
  const right = first.filter((t) => t.correct).length;
  if (run.series === 'flits') {
    const write = (wordId: string, repeat: boolean): Step => ({ wordId, mode: 'schrijf', repeat });
    const steps = [...run.words.map((w) => write(w, false)), ...run.words.filter((w) => wrong.has(w)).map((w) => write(w, true))];
    return { steps, done: answers.length, right };
  }
  const chosen = run.words.slice(0, CHOOSE_SIZE);
  const steps: Step[] = [
    ...chosen.map((wordId) => ({ wordId, mode: 'kies' as const, repeat: false })),
    ...chosen.filter((w) => wrong.has(w)).map((wordId) => ({ wordId, mode: 'kies' as const, repeat: true })),
    ...run.words.slice(CHOOSE_SIZE).map((wordId) => ({ wordId, mode: 'schrijf' as const, repeat: false })),
  ];
  return { steps, done: answers.length, right };
}

interface Finished {
  series: SeriesName;
  right: number;
  /** day of the last first answer */
  day: string;
}

/** runs in which every word got a first answer */
function finishedRuns(log: Attempt[]): Finished[] {
  const runs = new Map<number, { series: SeriesName; day: string; words: Map<string, boolean> }>();
  for (const t of log) {
    if (t.mission !== 'reeks' || t.judge === 'papa' || t.kind === 'extra' || !t.series || t.run === undefined) continue;
    const run = runs.get(t.run) ?? { series: t.series, day: t.day, words: new Map<string, boolean>() };
    if (!run.words.has(t.wordId)) {
      run.words.set(t.wordId, t.correct);
      run.day = t.day;
    }
    runs.set(t.run, run);
  }
  return [...runs.values()]
    .filter((r) => r.words.size >= runSize(r.series))
    .map((r) => ({ series: r.series, day: r.day, right: [...r.words.values()].filter(Boolean).length }));
}

export function seriesPoints(log: Attempt[]): number {
  let free = 0;
  const best = new Map<string, number>();
  for (const r of finishedRuns(log)) {
    if (r.day < CAP_FROM) free += r.right;
    else best.set(`${r.day} ${r.series}`, Math.max(best.get(`${r.day} ${r.series}`) ?? 0, r.right));
  }
  return [...best.values()].reduce((sum, right) => sum + right, free);
}

export function seriesStats(log: Attempt[]): Record<SeriesName, { finished: number; best: number }> {
  const stats = Object.fromEntries(SERIES.map((s) => [s, { finished: 0, best: 0 }])) as Record<SeriesName, { finished: number; best: number }>;
  for (const r of finishedRuns(log)) {
    stats[r.series].finished += 1;
    stats[r.series].best = Math.max(stats[r.series].best, r.right);
  }
  return stats;
}

export function mixedOpen(log: Attempt[]): boolean {
  const stats = seriesStats(log);
  return stats.verenkelen.best >= MIXED_AT && stats.verdubbelen.best >= MIXED_AT;
}
