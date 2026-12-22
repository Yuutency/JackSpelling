import { expect, test } from 'vitest';
import { parseWords } from './parseWords';

test('cleans a messy list: one clean word each', () => {
  expect(parseWords('1. Fiets\n\n  de deur \nfiets\nhet huis,\nzee-hond\n"één"\n42\n' + 'a'.repeat(31)))
    .toEqual(['fiets', 'deur', 'huis', 'zee-hond', 'één']);
});

test('curly apostrophes and decomposed letters stay one word, single letters go', () => {
  expect(parseWords('foto\u2019s\n\u2019s avonds\nzee\u0308n')).toEqual(["foto's", 'avonds', 'ze\u00ebn']);
});
