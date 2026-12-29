import { expect, test } from 'vitest';
import { PAIRS, explain, pairOf } from '../data/pairs';
import { replay, waitingForPapa } from './progress';
import { extraRound } from './round';
import { WORDS } from '../data/words';
import { newRun, runSteps, seriesStats, mixedOpen, CHOOSE_SIZE, RUN_SIZE, type Run } from './series';
import type { Attempt, Series } from './types';

const TEST_WORDS = ['zaak', 'zak', 'poot', 'pot', 'veer', 'ver', 'koken', 'kokken', 'spelen', 'spellen'];

const answer = (run: Run, series: Series, wordId: string, correct = true, repeat = false): Attempt => ({
  at: 0, day: '2026-12-24', wordId, mission: 'reeks', correct, judge: 'app', kind: repeat ? 'extra' : 'oefen', series, run: run.id,
});
const playAll = (run: Run, series: Series, wrong = 0) => run.words.map((w, i) => answer(run, series, w, i >= wrong));

test('pairs build singular and plural from the rule', () => {
  expect(pairOf('manen')).toMatchObject({ singular: 'maan', rule: 'verenkelen' });
  expect(pairOf('mannen')).toMatchObject({ singular: 'man', rule: 'verdubbelen' });
  expect(pairOf('scholen')).toMatchObject({ singular: 'school' });
  expect(explain(pairOf('manen')!)).toBe('aa klinkt lang: ma-nen, met één a.');
  expect(explain(pairOf('mannen')!)).toBe('a klinkt kort: man-nen, met twee keer n.');
});

test('enough unique pairs per rule, none of the test words', () => {
  const plurals = PAIRS.map((p) => p.plural);
  expect(new Set(plurals).size).toBe(plurals.length);
  for (const rule of ['verenkelen', 'verdubbelen']) {
    expect(PAIRS.filter((p) => p.rule === rule).length).toBeGreaterThanOrEqual(RUN_SIZE);
  }
  for (const p of PAIRS) {
    expect(TEST_WORDS).not.toContain(p.singular);
    expect(TEST_WORDS).not.toContain(p.plural);
  }
});

test('a run has 30 different words of its rule, mixed takes half of each', () => {
  for (const series of ['verenkelen', 'verdubbelen'] as const) {
    const run = newRun(series, 1);
    expect(new Set(run.words).size).toBe(RUN_SIZE);
    expect(run.words.every((w) => pairOf(w)!.rule === series)).toBe(true);
  }
  const mixed = newRun('gemengd', 1);
  expect(mixed.words.filter((w) => pairOf(w)!.rule === 'verenkelen')).toHaveLength(15);
});

test('25 to choose, wrong ones come back once, then 5 to write', () => {
  const run = newRun('verenkelen', 1);
  const start = runSteps(run, []);
  expect(start.steps).toHaveLength(RUN_SIZE);
  expect(start.steps.filter((s) => s.mode === 'schrijf')).toHaveLength(5);
  const log = run.words.slice(0, CHOOSE_SIZE).map((w, i) => answer(run, 'verenkelen', w, i !== 0));
  const after = runSteps(run, log);
  expect(after.done).toBe(CHOOSE_SIZE);
  expect(after.steps[after.done]).toEqual({ wordId: run.words[0], mode: 'kies', repeat: true });
  const again = runSteps(run, [...log, answer(run, 'verenkelen', run.words[0], false, true)]);
  expect(again.steps).toHaveLength(RUN_SIZE + 1);
  expect(again.steps[again.done].mode).toBe('schrijf');
});

test('points only come when the run is finished: one per first correct answer', () => {
  const run = newRun('verenkelen', 1);
  const log = playAll(run, 'verenkelen', 3);
  expect(replay(log.slice(0, -1)).points).toBe(0);
  expect(replay(log).points).toBe(27);
  expect(replay([...log, answer(run, 'verenkelen', run.words[0], true, true)]).points).toBe(27);
  expect(replay(log).monsters.size).toBe(0);
});

test('series answers leave monsters, streak and the extra round alone', () => {
  const run = newRun('verenkelen', 1);
  const log = playAll(run, 'verenkelen');
  const p = replay(log);
  expect(p.streak).toBe(0);
  expect(extraRound(WORDS, log, '2026-12-24')).toEqual([]);
});

test('papa judging series writing changes no monster and no points', () => {
  const run = newRun('verenkelen', 1);
  const mine: Attempt = { ...answer(run, 'verenkelen', 'manen'), judge: 'self', ref: 'd1' };
  const papa: Attempt = { ...mine, judge: 'papa', correct: false };
  const monster: Attempt = { at: 0, day: '2026-12-20', wordId: 'manen', mission: 'klankspringen', correct: true, judge: 'app', kind: 'monster' };
  expect(waitingForPapa([mine])).toBe(1);
  expect(waitingForPapa([mine, papa])).toBe(0);
  expect(replay([monster, mine, papa]).monsters.get('manen')!.lastWrong).toBe(false);
});

test('mixed opens after 24 of 30 in both series', () => {
  const a = newRun('verenkelen', 1);
  const b = newRun('verdubbelen', 2);
  expect(mixedOpen(playAll(a, 'verenkelen', 6))).toBe(false);
  expect(mixedOpen([...playAll(a, 'verenkelen', 6), ...playAll(b, 'verdubbelen', 7)])).toBe(false);
  expect(mixedOpen([...playAll(a, 'verenkelen', 6), ...playAll(b, 'verdubbelen', 6)])).toBe(true);
  expect(seriesStats(playAll(a, 'verenkelen', 6)).verenkelen).toEqual({ finished: 1, best: 24 });
});

const playOn = (day: string, id: number, series: Series, wrong = 0) => {
  const run = newRun(series, id);
  return playAll(run, series, wrong).map((t) => ({ ...t, day }));
};

test('per series and day only the best run counts', () => {
  const day = '2027-01-10';
  const first = playOn(day, 1, 'verenkelen', 10);
  const better = playOn(day, 2, 'verenkelen', 4);
  const worse = playOn(day, 3, 'verenkelen', 20);
  expect(replay(first).points).toBe(20);
  expect(replay([...first, ...better]).points).toBe(26);
  expect(replay([...first, ...better, ...worse]).points).toBe(26);
});

test('another day and another series count on their own', () => {
  const log = [
    ...playOn('2027-01-10', 1, 'verenkelen', 10),
    ...playOn('2027-01-11', 2, 'verenkelen', 10),
    ...playOn('2027-01-11', 3, 'verdubbelen', 5),
  ];
  expect(replay(log).points).toBe(65);
});

test('a run belongs to the day of its last first answer', () => {
  const early = playOn('2027-01-10', 1, 'verenkelen', 10);
  const overnight = playOn('2027-01-11', 2, 'verenkelen', 10).map((t, i) => (i === 0 ? { ...t, day: '2027-01-10' } : t));
  expect(replay([...early, ...overnight]).points).toBe(40);
});

test('runs finished before the limit keep all their points', () => {
  const day = '2026-12-30';
  expect(replay([...playOn(day, 1, 'verenkelen'), ...playOn(day, 2, 'verenkelen')]).points).toBe(60);
});
