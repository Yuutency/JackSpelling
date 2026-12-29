// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { say } from '../audio/say';
import type { Run } from '../rules/series';
import type { Attempt } from '../rules/types';
import { addDrawing } from '../store/db';
import { Flits, FLITS_MS } from './Flits';

vi.mock('../audio/say', () => ({ say: vi.fn(async () => 'spoken'), stopSaying: vi.fn() }));
vi.mock('../store/db', () => ({ addDrawing: vi.fn(async () => {}) }));

const RUN: Run = {
  id: 9,
  series: 'flits',
  words: ['trein', 'klein', 'geit', 'plein', 'reis', 'ijs', 'fijn', 'saus', 'blauw', 'auto', 'goud', 'hout', 'licht', 'nacht', 'acht'],
};
const answered = (n: number): Attempt[] => RUN.words.slice(0, n).map((wordId) => ({
  at: 0, day: '2026-12-24', wordId, mission: 'reeks', correct: true, judge: 'self', kind: 'oefen', series: 'flits', run: 9,
}));

let saved: Attempt[];
function Harness({ start = [] }: { start?: Attempt[] }) {
  const [log, setLog] = useState(start);
  return <Flits run={RUN} log={log} onDone={() => {}} record={async (a) => { saved.push(a); setLog((l) => [...l, a]); }} />;
}

beforeEach(() => {
  saved = [];
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.mocked(say).mockClear();
  vi.mocked(addDrawing).mockClear();
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
  HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new Blob(['png'], { type: 'image/png' })); };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const wait = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const click = async (name: string) => { fireEvent.click(button(name)); await wait(); };
const start = async (name = 'Start') => { await wait(500); await click(name); };
async function write(judgement: 'Juist' | 'Nog oefenen') {
  await wait(FLITS_MS);
  fireEvent.pointerDown(screen.getByLabelText('Schrijfvlak'), { pointerType: 'pen', pointerId: 1 });
  await wait();
  await click('Kijk na');
  await wait(500);
  await click(judgement);
}

test('the word flashes, disappears, and then he writes', async () => {
  const { container } = render(<Harness />);
  await start();
  expect(screen.getByText('trein')).toBeTruthy();
  expect(say).toHaveBeenCalledWith('trein');
  expect(screen.queryByLabelText('Schrijfvlak')).toBeNull();
  await wait(FLITS_MS - 1);
  expect(screen.getByText('trein')).toBeTruthy();
  await wait(1);
  expect(container.textContent).not.toContain('trein');
  expect(screen.getByLabelText('Schrijfvlak')).toBeTruthy();
});

test('right: saved with the drawing, a silly face, then the next word', async () => {
  render(<Harness />);
  await start();
  await write('Juist');
  expect(saved).toEqual([expect.objectContaining({ wordId: 'trein', mission: 'reeks', series: 'flits', run: 9, correct: true, judge: 'self', kind: 'oefen' })]);
  expect(addDrawing).toHaveBeenCalledWith(expect.objectContaining({ wordId: 'trein', series: 'flits', run: 9 }));
  expect(screen.getByText('Juist!')).toBeTruthy();
  expect(document.querySelector('.gek')).toBeTruthy();
  await wait(500);
  await click('Verder');
  expect(screen.getByText('klein')).toBeTruthy();
});

test('wrong: straight to the next word, no face, and it comes back at the end', async () => {
  render(<Harness />);
  await start();
  await write('Nog oefenen');
  expect(saved[0].correct).toBe(false);
  expect(document.querySelector('.gek')).toBeNull();
  expect(screen.getByText('Woord 2 van 16')).toBeTruthy();
  expect(screen.getByText('klein')).toBeTruthy();
});

test('the last word gives the points', async () => {
  render(<Harness start={answered(14)} />);
  await start('Verder waar je was');
  await write('Juist');
  await wait(500);
  await click('Verder');
  expect(screen.getByText('Reeks klaar!')).toBeTruthy();
  expect(screen.getByText('15 van 15 juist: 15 punten erbij.')).toBeTruthy();
});
