import { seriesPoints } from './series';
import type { Attempt } from './types';

export type Step = 1 | 2 | 3 | 4;
export type Rank = 'Klankridder' | 'Woordmeester' | 'Leeskampioen' | 'Meesterspits' | 'Aanvoerder' | 'Voetballegende';
export interface Monster {
  wordId: string;
  step: Step;
  stepDay: string;
  lastWrong: boolean;
  /** written well enough for Basisspeler, papa has not looked yet */
  waiting?: boolean;
}
export interface Progress {
  monsters: Map<string, Monster>;
  points: number;
  streak: number;
  rank: Rank | null;
  nextRank: { name: Rank; at: number } | null;
  teams: number;
  inTeam: number;
}

export const STEP_NAMES: Record<Step, string> = {
  1: 'Gescout', 2: 'Op proef', 3: 'Op de bank', 4: 'Basisspeler',
};
export const GAP_DAYS: Record<1 | 2 | 3, number> = { 1: 1, 2: 2, 3: 4 };
export const TEAM_SIZE = 11;
const RANKS: { name: Rank; at: number }[] = [
  { name: 'Klankridder', at: 50 },
  { name: 'Woordmeester', at: 150 },
  { name: 'Leeskampioen', at: 300 },
  { name: 'Meesterspits', at: 600 },
  { name: 'Aanvoerder', at: 1000 },
  { name: 'Voetballegende', at: 1500 },
];

export function dayKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function daysBetween(a: string, b: string): number {
  const utc = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(b) - utc(a)) / 86_400_000);
}

/** writings papa has not judged yet */
export function waitingForPapa(log: Attempt[]): number {
  const judged = new Set(log.filter((t) => t.judge === 'papa').map((t) => t.ref));
  return log.filter((t) => t.judge === 'self' && t.ref && !judged.has(t.ref)).length;
}

export function replay(log: Attempt[]): Progress {
  const monsters = new Map<string, Monster>();
  let points = 0;
  let streak = 0;

  for (const t of log) {
    // series have their own points and no monsters
    if (t.kind === 'extra' || t.mission === 'reeks') continue;

    if (t.judge === 'papa') {
      // a review of earlier writing: its day is the day of writing, and it never takes anything back
      const reviewed = monsters.get(t.wordId);
      if (!reviewed) continue;
      reviewed.waiting = false;
      if (!t.correct) reviewed.lastWrong = true;
      else if (reviewed.step === 3 && daysBetween(reviewed.stepDay, t.day) >= GAP_DAYS[3]) {
        reviewed.step = 4;
        reviewed.stepDay = t.day;
        points += 5;
      }
      continue;
    }

    if (t.correct) {
      points += 1;
      streak += 1;
      if (streak % 10 === 0) points += 5;
    } else {
      streak = 0;
    }

    const m = monsters.get(t.wordId);
    if (!m) {
      if (t.kind !== 'monster') continue;
      monsters.set(t.wordId, { wordId: t.wordId, step: 1, stepDay: t.day, lastWrong: !t.correct });
      continue;
    }
    m.lastWrong = !t.correct;
    // the tablet date was ahead and got corrected: start counting again from today
    if (daysBetween(m.stepDay, t.day) < 0) m.stepDay = t.day;
    if (t.kind !== 'monster') continue;
    if (t.judge === 'self' && t.correct && m.step === 3 && daysBetween(m.stepDay, t.day) >= GAP_DAYS[3]) m.waiting = true;
    // his own judgement stops at Op de bank
    if (t.correct && m.step < (t.judge === 'self' ? 3 : 4) && daysBetween(m.stepDay, t.day) >= GAP_DAYS[m.step as 1 | 2 | 3]) {
      m.step = (m.step + 1) as Step;
      m.stepDay = t.day;
      points += 5;
    }
  }

  points += seriesPoints(log);

  const basis = [...monsters.values()].filter((m) => m.step === 4).length;
  return {
    monsters,
    points,
    streak,
    rank: [...RANKS].reverse().find((r) => points >= r.at)?.name ?? null,
    nextRank: RANKS.find((r) => points < r.at) ?? null,
    teams: Math.floor(basis / TEAM_SIZE),
    inTeam: basis % TEAM_SIZE,
  };
}
