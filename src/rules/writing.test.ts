import { describe, expect, test } from 'vitest';
import { WORDS } from '../data/words';
import { replay } from './progress';
import { allWords, extraRound, planRound, planWriting, type Item } from './round';
import type { Attempt, CustomWord } from './types';

const d = (n: number) => `2026-12-${String(n).padStart(2, '0')}`;
const self = (day: number, wordId = 'maan', correct = true): Attempt => ({
  at: 0, day: d(day), wordId, mission: 'schrijven', correct, judge: 'self', kind: 'monster',
});
const papa = (day: number, correct = true, wordId = 'maan'): Attempt => ({ ...self(day, wordId, correct), judge: 'papa' });
const app = (day: number, wordId: string): Attempt => ({ ...self(day, wordId), mission: 'klankspringen', judge: 'app' });
const custom = (id: string, extra: Partial<CustomWord> = {}): CustomWord => ({ id, text: id, addedAt: 0, ...extra });
const ids = (items: Item[], kind?: Item['kind']) => items.filter((i) => !kind || i.kind === kind).map((i) => i.word.id);
const toStep3 = [self(1), self(2), self(4)];

describe('replay', () => {
  test('own judgement never goes past Op de bank', () => {
    expect(replay([...toStep3, self(10), self(20)]).monsters.get('maan')!.step).toBe(3);
  });

  test('papa raises to Basisspeler with 5 points, no answer point', () => {
    const log = [...toStep3, self(8)];
    const before = replay(log);
    const after = replay([...log, papa(8)]);
    expect(after.monsters.get('maan')).toMatchObject({ step: 4, stepDay: d(8) });
    expect(after.points).toBe(before.points + 5);
    expect(after.streak).toBe(before.streak);
  });

  test('papa counts the day of writing, not of reviewing', () => {
    // written on day 5, one day after step 3: too early however late the review comes
    expect(replay([...toStep3, self(5), self(12), papa(5)]).monsters.get('maan')!.step).toBe(3);
  });

  test('a late review does not move stepDay back', () => {
    const m = replay([...toStep3, app(9, 'maan'), papa(8)]).monsters.get('maan')!;
    expect(m).toMatchObject({ step: 4, stepDay: d(9) });
  });

  test('papa rejecting sets lastWrong and removes nothing', () => {
    const p = replay([...toStep3, papa(4, false)]);
    expect(p.monsters.get('maan')).toMatchObject({ step: 3, lastWrong: true });
    expect(p.points).toBe(replay(toStep3).points);
  });

  test('papa cannot create a monster', () => {
    expect(replay([papa(1)]).monsters.size).toBe(0);
  });
});

describe('rounds with own words', () => {
  const words = (...c: CustomWord[]) => allWords(WORDS, c);

  test('a pasted word that is built in stays one word', () => {
    const all = words(custom('maan'), custom('fiets'));
    expect(all.filter((w) => w.id === 'maan')).toHaveLength(1);
    expect(all.find((w) => w.id === 'maan')).toMatchObject({ answer: 'lang', custom: true });
    expect(all.find((w) => w.id === 'fiets')).toMatchObject({ rule: 'schrijven', custom: true });
  });

  test('a word without lang/kort never appears in Klankspringen', () => {
    for (let i = 0; i < 20; i++) expect(ids(planRound(words(custom('fiets')), [], d(1)))).not.toContain('fiets');
  });

  test('pasted words are the first new monsters, 2 a day over both missions', () => {
    const all = words(custom('fiets'), custom('deur'), custom('vaas', { answer: 'lang', vowel: [1, 3] }));
    const round = planRound(all, [], d(1));
    expect(ids(round, 'monster')).toEqual(['vaas']);
    const log = round.map((i) => ({ ...app(1, i.word.id), kind: i.kind }));
    const writing = planWriting(all, log, d(1));
    expect(ids(writing, 'monster')).toHaveLength(1);
    expect(['fiets', 'deur']).toContain(ids(writing, 'monster')[0]);
  });

  test('writing gives 3 words, fewer after writing today, none after 3', () => {
    const all = words();
    expect(planWriting(all, [], d(1))).toHaveLength(3);
    expect(planWriting(all, [self(1, 'maan')], d(1))).toHaveLength(2);
    expect(planWriting(all, [self(1, 'maan'), self(1, 'man'), self(1, 'ram')], d(1))).toEqual([]);
  });

  test('writing and reviewing do not shorten Klankspringen', () => {
    expect(planRound(words(), [self(1, 'maan'), papa(1)], d(1))).toHaveLength(10);
  });

  test('the extra round has only words with lang/kort', () => {
    expect(ids(extraRound(words(custom('fiets')), [self(1, 'fiets')], d(1)))).toEqual([]);
  });
});

describe('review findings', () => {
  const pasted = ['fiets', 'deur', 'neus', 'huis', 'boek'].map((id, i) => custom(id, { addedAt: i }));
  const all = allWords(WORDS, pasted);
  const step3 = (id: string) => [self(1, id), self(2, id), self(4, id)];
  const three = ['fiets', 'deur', 'neus'];

  test('words waiting for papa do not crowd out new pasted words', () => {
    const log = [...three.flatMap(step3), ...three.map((id) => self(8, id))];
    for (let i = 0; i < 20; i++) {
      const picked = ids(planWriting(all, log, d(9)));
      expect(picked).toEqual(expect.arrayContaining(['huis', 'boek']));
    }
  });

  test('a free new place always goes to a new pasted word, even with 3 due', () => {
    const log = three.map((id) => self(1, id));
    for (let i = 0; i < 20; i++) {
      expect(ids(planWriting(all, log, d(2)), 'monster').some((id) => id === 'huis' || id === 'boek')).toBe(true);
    }
  });

  test('a rejected word is due again', () => {
    const log = [...step3('fiets'), self(8, 'fiets'), papa(8, false, 'fiets')];
    expect(ids(planWriting(all, log, d(9)), 'monster')).toContain('fiets');
  });
});
