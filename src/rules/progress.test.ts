import { describe, expect, test } from 'vitest';
import { daysBetween, dayKey, replay } from './progress';
import type { Attempt, Kind } from './types';

const day = (n: number) => dayKey(new Date(2026, 11, n));
const a = (d: number, correct = true, wordId = 'maan', kind: Kind = 'monster'): Attempt => ({
  at: 0, day: day(d), wordId, mission: 'klankspringen', correct, judge: 'app', kind,
});

describe('steps', () => {
  test('first monster attempt scouts, even when wrong', () => {
    expect(replay([a(1, false)]).monsters.get('maan')!.step).toBe(1);
    expect(replay([a(1, false)]).points).toBe(0);
    expect(replay([a(1)]).points).toBe(1);
  });

  test('full path', () => {
    const p = replay([a(1), a(2), a(4), a(8)]);
    expect(p.monsters.get('maan')!.step).toBe(4);
    expect(p.points).toBe(19);
  });

  test('too early gives no step', () => {
    expect(replay([a(1), a(2), a(3)]).monsters.get('maan')!.step).toBe(2);
  });

  test('wrong keeps step and sets lastWrong, correct clears it', () => {
    const wrong = replay([a(1), a(2), a(3, false)]).monsters.get('maan')!;
    expect(wrong).toMatchObject({ step: 2, lastWrong: true });
    expect(replay([a(1), a(2), a(3, false), a(4)]).monsters.get('maan')!.lastWrong).toBe(false);
  });

  test('date set back gives no step but keeps the point', () => {
    const p = replay([a(24), a(20)]);
    expect(p.monsters.get('maan')!.step).toBe(1);
    expect(p.points).toBe(2);
  });
});

describe('points', () => {
  test('oefen gives points but no monster', () => {
    const p = replay([a(1, true, 'kaas', 'oefen')]);
    expect(p.points).toBe(1);
    expect(p.monsters.size).toBe(0);
  });

  test('extra gives nothing and leaves the streak', () => {
    const p = replay([a(1, true, 'kaas', 'oefen'), a(1, false, 'kaas', 'extra')]);
    expect(p.points).toBe(1);
    expect(p.streak).toBe(1);
  });

  const many = (n: number) => Array.from({ length: n }, (_, i) => a(1, true, `w${i}`, 'oefen'));

  test('10 correct in a row gives 5 extra, a wrong one resets', () => {
    expect(replay(many(10)).points).toBe(15);
    expect(replay([...many(3), a(1, false, 'x', 'oefen')]).streak).toBe(0);
  });

  test('ranks', () => {
    // n correct in a row = n + 5 * floor(n / 10) points
    expect(replay(many(34))).toMatchObject({ points: 49, rank: null, nextRank: { name: 'Klankridder', at: 50 } });
    expect(replay(many(35))).toMatchObject({ points: 50, rank: 'Klankridder' });
    expect(replay(many(200))).toMatchObject({ points: 300, rank: 'Leeskampioen', nextRank: { name: 'Meesterspits', at: 600 } });
    expect(replay(many(400))).toMatchObject({ points: 600, rank: 'Meesterspits' });
    expect(replay(many(670))).toMatchObject({ points: 1005, rank: 'Aanvoerder' });
    expect(replay(many(1000))).toMatchObject({ points: 1500, rank: 'Voetballegende', nextRank: null });
  });

  test('12 basisspelers make one full team and one over', () => {
    const log = Array.from({ length: 12 }, (_, i) =>
      [1, 2, 4, 8].map((d) => a(d, true, `w${i}`))).flat();
    expect(replay(log)).toMatchObject({ teams: 1, inTeam: 1 });
  });
});

test('daysBetween ignores daylight saving', () => {
  expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2);
});

describe('review findings', () => {
  test('a wrong oefen answer on a monster is remembered, without a step', () => {
    const m = replay([a(1), a(2, false, 'maan', 'oefen')]).monsters.get('maan')!;
    expect(m).toMatchObject({ step: 1, lastWrong: true });
    expect(replay([a(1), a(2, false, 'maan', 'oefen'), a(3, true, 'maan', 'oefen')]).monsters.get('maan'))
      .toMatchObject({ step: 1, lastWrong: false });
  });

  test('after a corrected forward date the monster can grow again', () => {
    const p = replay([a(60), a(2), a(3)]);
    expect(p.monsters.get('maan')).toMatchObject({ step: 2, stepDay: day(3) });
  });
});
