import { expect, test } from 'vitest';
import { parseWords } from './parseWords';

test('cleans a messy list: one clean word each', () => {
  expect(parseWords('1. Fiets\n\n  de deur \nfiets\nhet huis,\nzee-hond\n"één"\n42\n' + 'a'.repeat(31)))
    .toEqual(['fiets', 'deur', 'huis', 'zee-hond', 'één']);
});
