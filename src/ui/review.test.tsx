// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { PapaReview } from './PapaReview';
import { Home } from './Home';
import { FirstStart } from './FirstStart';
import { waitingForPapa } from '../rules/progress';
import { replay } from '../rules/progress';
import { addDrawing, emptyData, loadDrawings, loadLog, replaceAll } from '../store/db';
import type { Attempt } from '../rules/types';

vi.mock('../audio/say', () => ({ say: vi.fn(async () => 'spoken'), stopSaying: vi.fn() }));

const drawing = (id: string, wordId: string, at: number, day: string) => ({
  id, wordId, day, at, png: new Blob(['p'], { type: 'image/png' }), reviewed: false,
});
beforeEach(async () => {
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  await replaceAll(emptyData());
  await addDrawing(drawing('b', 'man', 2, '2026-12-21'));
  await addDrawing(drawing('a', 'maan', 1, '2026-12-20'));
});
afterEach(cleanup);

test.each([['Goed', true], ['Niet goed', false]])('%s: oldest first, one papa attempt with the writing day', async (name, correct) => {
  const onChanged = vi.fn();
  render(<PapaReview onChanged={onChanged} />);
  await screen.findByText('maan');
  const choice = screen.getByRole('button', { name });
  // a tap right after a drawing appears is not a judgement
  fireEvent.click(choice);
  await new Promise((done) => setTimeout(done, 420));
  expect(await loadLog()).toEqual([]);
  fireEvent.click(choice);
  fireEvent.click(choice);
  await screen.findByText('man');
  expect(await loadLog()).toMatchObject([{ wordId: 'maan', judge: 'papa', mission: 'schrijven', day: '2026-12-20', ref: 'a', correct }]);
  expect((await loadDrawings()).map((d) => d.reviewed)).toEqual([true, false]);
  expect(onChanged).toHaveBeenCalledTimes(1);
});

test('says when nothing is left', async () => {
  await replaceAll(emptyData());
  render(<PapaReview onChanged={() => {}} />);
  expect(await screen.findByText('Niets om na te kijken.')).toBeTruthy();
});

test('counts writings papa has not judged', () => {
  const w = (ref: string, judge: Attempt['judge']): Attempt => ({
    at: 0, day: '2026-12-20', wordId: 'maan', mission: 'schrijven', correct: true, judge, kind: 'monster', ref,
  });
  expect(waitingForPapa([w('a', 'self'), w('b', 'self'), w('a', 'papa')])).toBe(1);
});

test('home tells papa how many wait', () => {
  render(<Home name="Sam" progress={replay([])} waiting={3} canPlay onStart={() => {}} onExtra={() => {}} onTeam={() => {}} onIntro={() => {}} />);
  expect(screen.getByText('Papa: 3 woorden om na te kijken')).toBeTruthy();
});

test('the explanation can be closed early when replayed', () => {
  const onDone = vi.fn();
  render(<FirstStart name="Sam" onDone={onDone} />);
  fireEvent.click(screen.getByRole('button', { name: 'Sluiten' }));
  expect(onDone).toHaveBeenCalledWith('Sam');
});
