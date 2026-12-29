// @vitest-environment jsdom
import { PAIRS } from '../data/pairs';
import { WEETWOORDEN } from '../data/weetwoorden';
import { WORDS } from '../data/words';
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { PapaWords } from './PapaWords';
import { PapaRecordings } from './PapaRecordings';
import { emptyData, loadWords, replaceAll, saveRecording } from '../store/db';

vi.mock('../audio/say', () => ({ say: vi.fn(), stopSaying: vi.fn(), BIJNA: 'Bijna! Luister nog eens', PHRASES: ['Bijna! Luister nog eens'] }));
beforeEach(() => replaceAll(emptyData()));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const click = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));
const paste = async (text: string) => {
  fireEvent.input(screen.getByLabelText('Woorden plakken, één per regel'), { target: { value: text } });
  await click('Toevoegen');
};

test('adding shows each word once', async () => {
  render(<PapaWords onChanged={() => {}} />);
  await paste('fiets\nfiets\nvaas');
  await paste('Fiets');
  await waitFor(async () => expect((await loadWords()).map((w) => w.id)).toEqual(['fiets', 'vaas']));
  expect(await screen.findAllByRole('listitem')).toHaveLength(2);
});

test('lang is saved only with a tapped vowel, geen removes it', async () => {
  render(<PapaWords onChanged={() => {}} />);
  await paste('vaas');
  await click('vaas lang');
  expect((await loadWords())[0].answer).toBeUndefined();
  await click('aa');
  await waitFor(async () => expect((await loadWords())[0]).toMatchObject({ answer: 'lang', vowel: [1, 3] }));
  await click('vaas geen');
  await waitFor(async () => expect((await loadWords())[0].answer).toBeUndefined());
});

test('delete asks to confirm', async () => {
  const confirm = vi.fn(() => false);
  vi.stubGlobal('confirm', confirm);
  render(<PapaWords onChanged={() => {}} />);
  await paste('vaas');
  await click('vaas verwijderen');
  expect(await loadWords()).toHaveLength(1);
  confirm.mockReturnValue(true);
  await click('vaas verwijderen');
  await waitFor(async () => expect(await loadWords()).toHaveLength(0));
});

test('words without a recording come first, then the sentences', async () => {
  await saveRecording('maan', new Blob(['x']));
  render(<PapaRecordings name="Sam" />);
  const words = new Set([...WORDS.map((w) => w.text), ...PAIRS.map((pair) => pair.plural), ...WEETWOORDEN]).size;
  // 7 intro pages, 2 fixed sentences, 4 series rules
  await screen.findByText(`1 van ${words + 13} ingesproken`);
  const shown = screen.getAllByRole('listitem').map((li) => li.querySelector('.text')!.textContent);
  expect(shown.indexOf('maan')).toBe(words - 1);
  expect(shown.slice(-13)).toContain('Bijna! Luister nog eens');
  expect(shown.some((t) => t!.startsWith('Hallo Sam!'))).toBe(true);
});

test('vowels with other accents can be tapped', async () => {
  render(<PapaWords onChanged={() => {}} />);
  await paste('crème');
  await click('crème lang');
  expect(screen.getByRole('button', { name: 'è' })).toBeTruthy();
});
