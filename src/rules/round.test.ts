import { describe, expect, test } from 'vitest';
import { WORDS } from '../data/words';
import { extraRound, planRound, type Item } from './round';
import type { Attempt, Kind } from './types';

const d = (n: number) => `2026-12-${String(n).padStart(2, '0')}`;
const a = (day: number, wordId: string, correct = true, kind: Kind = 'monster'): Attempt => ({
  at: 0, day: d(day), wordId, mission: 'klankspringen', correct, judge: 'app', kind,
});
const asAttempts = (items: Item[], day: number) => items.map((i) => a(day, i.word.id, true, i.kind));
const monsters = (items: Item[]) => items.filter((i) => i.kind === 'monster').map((i) => i.word.id);

describe('planRound', () => {
  test('day one: 10 words, 2 new monsters, 8 oefen, all spoken', () => {
    const r = planRound(WORDS, [], d(1));
    expect(r).toHaveLength(10);
    expect(monsters(r)).toHaveLength(2);
    expect(r.every((i) => i.spoken)).toBe(true);
    expect(new Set(r.map((i) => i.word.id)).size).toBe(10);
  });

  test('includes due monsters next to 2 new ones', () => {
    const r = planRound(WORDS, [a(1, 'maan'), a(1, 'man')], d(2));
    expect(monsters(r)).toEqual(expect.arrayContaining(['maan', 'man']));
    expect(monsters(r)).toHaveLength(4);
  });

  test('a wrong monster is due the next day even before its gap', () => {
    const log = [a(1, 'maan'), a(2, 'maan'), a(3, 'maan', false)];
    expect(monsters(planRound(WORDS, log, d(4)))).toContain('maan');
  });

  test('many due monsters still leave room for 2 new ones', () => {
    const log = WORDS.slice(0, 20).map((w) => a(1, w.id));
    const r = planRound(WORDS, log, d(2));
    const fresh = monsters(r).filter((id) => !log.some((t) => t.wordId === id));
    expect(r).toHaveLength(10);
    expect(fresh).toHaveLength(2);
  });

  test('reopened after 4 answers: only the rest, nothing twice', () => {
    const first = planRound(WORDS, [], d(1));
    const done = [...first.filter((i) => i.kind === 'monster'), ...first.filter((i) => i.kind === 'oefen')].slice(0, 4);
    const rest = planRound(WORDS, asAttempts(done, 1), d(1));
    expect(rest).toHaveLength(6);
    expect(rest.filter((i) => done.some((x) => x.word.id === i.word.id))).toEqual([]);
    expect(monsters(rest)).toHaveLength(0);
  });

  test('empty after 10 answers', () => {
    expect(planRound(WORDS, asAttempts(planRound(WORDS, [], d(1)), 1), d(1))).toEqual([]);
  });

  test('not spoken from Op de bank on', () => {
    const log = [a(1, 'maan'), a(2, 'maan'), a(4, 'maan')];
    const item = planRound(WORDS, log, d(8)).find((i) => i.word.id === 'maan')!;
    expect(item.spoken).toBe(false);
  });
});

test('extraRound repeats today with kind extra', () => {
  const log = asAttempts(planRound(WORDS, [], d(1)), 1);
  const r = extraRound(WORDS, log, d(1));
  expect(r).toHaveLength(10);
  expect(r.every((i) => i.kind === 'extra')).toBe(true);
  expect(r.every((i) => log.some((t) => t.wordId === i.word.id))).toBe(true);
});

test('a freshly missed word goes before older due monsters', () => {
  const log = [
    ...WORDS.slice(0, 20).map((w) => a(1, w.id)),
    a(2, WORDS[30].id), a(3, WORDS[30].id), a(3, WORDS[30].id, false),
  ];
  expect(monsters(planRound(WORDS, log, d(10)))).toContain(WORDS[30].id);
});
