import { describe, expect, test } from 'vitest';
import { WORDS } from './words';

const VOWELS = 'aeiou';
const TEST_WORDS = ['zaak', 'zak', 'poot', 'pot', 'veer', 'ver', 'koken', 'kokken', 'spelen', 'spellen'];

describe('word list', () => {
  test('has at least 70 unique words', () => {
    expect(WORDS.length).toBeGreaterThanOrEqual(70);
    expect(new Set(WORDS.map((w) => w.id)).size).toBe(WORDS.length);
  });

  test('contains no test words', () => {
    expect(WORDS.filter((w) => TEST_WORDS.includes(w.text))).toEqual([]);
  });

  test('marked part is a vowel', () => {
    for (const w of WORDS) {
      const marked = w.text.slice(...w.vowel!);
      expect(marked, w.text).toMatch(/^([aeiou])\1?$/);
    }
  });

  test('answer matches spelling', () => {
    for (const w of WORDS) {
      const [start, end] = w.vowel!;
      const next = w.text[end];
      const after = w.text[end + 1];
      const openSyllable = !!next && !VOWELS.includes(next) && !!after && VOWELS.includes(after);
      const expected = end - start === 2 || openSyllable ? 'lang' : 'kort';
      expect(w.answer, w.text).toBe(expected);
    }
  });
});
