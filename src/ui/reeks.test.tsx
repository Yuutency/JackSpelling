// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { say, sayAll } from '../audio/say';
import pkg from '../../package.json';
import { App } from './App';
import { Reeks } from './Reeks';
import { Reeksen } from './Reeksen';
import { pairOf } from '../data/pairs';
import { replay } from '../rules/progress';
import { CHOOSE_SIZE, type Run } from '../rules/series';
import type { Attempt } from '../rules/types';
import { addDrawing, emptyData, loadDrawings, loadLog, loadMeta, replaceAll, saveMeta, saveWord, addAttempt } from '../store/db';
import { exportBackup, parseBackup } from '../store/backup';
import { PapaReview } from './PapaReview';
import { PapaRecordings } from './PapaRecordings';
import { Papa } from './Papa';

vi.mock('../audio/say', () => ({
  say: vi.fn(async () => 'spoken'), sayAll: vi.fn(async () => 'spoken'), stopSaying: vi.fn(),
  BIJNA: 'Bijna! Luister nog eens', SCHRIJF: 'Schrijf het woord dat je hoort.', PHRASES: [],
}));
vi.mock('../audio/speak', () => ({ LOCK_MS: 2000, forgetSpeechFailure: () => {}, hasDutchVoice: async () => true, speechFailed: () => false }));

beforeEach(async () => {
  vi.mocked(say).mockClear();
  vi.mocked(sayAll).mockClear();
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
  HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new Blob(['png'], { type: 'image/png' })); };
  Object.defineProperty(navigator, 'storage', { value: { persist: async () => true }, configurable: true });
  await replaceAll(emptyData());
});
afterEach(cleanup);

const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement;
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 50)); });
const click = async (name: string | RegExp) => { fireEvent.click(button(name)); await flush(); };
const moment = () => act(async () => { await new Promise((r) => setTimeout(r, 420)); });

// 25 to choose, then 5 to write
const RUN: Run = {
  id: 7,
  words: ['manen', 'ramen', 'bomen', 'boten', 'muren', 'taken', 'schapen', 'stenen', 'peren', 'zepen', 'uren', 'ogen', 'bonen',
    'kranen', 'scholen', 'straten', 'benen', 'jaren', 'beren', 'tenen', 'weken', 'noten', 'oren', 'vuren', 'sturen',
    'haken', 'zagen', 'platen', 'palen', 'bogen'],
};

const answered = (n: number): Attempt[] => RUN.words.slice(0, n).map((wordId) => ({
  at: 0, day: '2026-12-24', wordId, mission: 'reeks', correct: true, judge: 'app', kind: 'oefen', series: 'verenkelen', run: 7,
}));

let saved: Attempt[];
function Harness({ start = [], run = RUN, onDone = () => {} }: { start?: Attempt[]; run?: Run; onDone?: () => void }) {
  const [log, setLog] = useState<Attempt[]>(start);
  return <Reeks series="verenkelen" run={run} log={log} onDone={onDone} record={async (a) => { saved.push(a); setLog((l) => [...l, a]); }} />;
}
beforeEach(() => void (saved = []));

test('the rule is shown and read before the series starts', async () => {
  render(<Harness />);
  await flush();
  expect(screen.getByText(/lange klank met één letter/)).toBeTruthy();
  expect(say).toHaveBeenCalledWith(expect.stringContaining('lange klank met één letter'));
  await moment();
  await click('Start');
  expect(screen.getByText('Woord 1 van 30')).toBeTruthy();
});

test('he sees the singular, hears the plural, chooses the vowel', async () => {
  const { container } = render(<Harness />);
  await flush();
  await moment();
  await click('Start');
  expect(screen.getByText('1 maan')).toBeTruthy();
  expect(say).toHaveBeenCalledWith('manen');
  expect(container.textContent).not.toContain('manen');
  expect(button('Klaar').disabled).toBe(true);
  await click('a');
  await click('Klaar');
  expect(saved).toEqual([expect.objectContaining({ wordId: 'manen', mission: 'reeks', series: 'verenkelen', run: 7, correct: true, kind: 'oefen' })]);
  expect(screen.getByText('Juist!')).toBeTruthy();
  expect(document.querySelector('.gek')).toBeTruthy();
});

test('a wrong choice explains the rule and the word comes back', async () => {
  render(<Harness />);
  await flush();
  await moment();
  await click('Start');
  await click('aa');
  await click('Klaar');
  expect(saved[0].correct).toBe(false);
  expect(document.querySelector('.gek')).toBeNull();
  expect(screen.getByText('aa klinkt lang: ma-nen, met één a.')).toBeTruthy();
  expect(sayAll).toHaveBeenCalledWith(['Bijna! Luister nog eens', 'manen']);
  await moment();
  await click('Verder');
  expect(screen.getByText('Woord 2 van 31')).toBeTruthy();
});

test('going on later starts where he was', async () => {
  render(<Harness start={answered(3)} />);
  await flush();
  await moment();
  await click('Verder waar je was');
  expect(screen.getByText('Woord 4 van 30')).toBeTruthy();
});

test('mixed asks for both letters', async () => {
  const run = { ...RUN, words: ['mannen', ...RUN.words.slice(1)] };
  render(<Reeks series="gemengd" run={run} log={[]} onDone={() => {}} record={async (a) => void saved.push(a)} />);
  await flush();
  await moment();
  await click('Start');
  await click('a');
  expect(button('Klaar').disabled).toBe(true);
  await click('nn');
  await click('Klaar');
  expect(saved[0].correct).toBe(true);
});

test('the last words are written, then the points come', async () => {
  render(<Harness start={answered(29)} />);
  await flush();
  await moment();
  await click('Verder waar je was');
  expect(screen.getByText('1 boog')).toBeTruthy();
  fireEvent.pointerDown(screen.getByLabelText('Schrijfvlak'), { pointerType: 'pen', pointerId: 1 });
  await flush();
  await click('Kijk na');
  await moment();
  await click('Juist');
  expect(await screen.findByText('Reeks klaar!')).toBeTruthy();
  expect(screen.getByText('30 van 30 juist: 30 punten erbij.')).toBeTruthy();
  expect(await loadDrawings()).toEqual([expect.objectContaining({ wordId: 'bogen', series: 'verenkelen', run: 7 })]);
});

test('the menu keeps mixed locked until both series are good enough', async () => {
  const onStart = vi.fn();
  render(<Reeksen log={[]} onStart={onStart} onBack={() => {}} />);
  expect(button(/Gemengd/).disabled).toBe(true);
  expect(screen.getByText('Gemengd gaat open bij 24 van de 30 in de twee andere reeksen.')).toBeTruthy();
  await click(/Verenkelen/);
  expect(onStart).toHaveBeenCalledWith('verenkelen');
});

test('from home: the run is remembered and resumed', async () => {
  await saveMeta({ name: 'Sam', introSeen: true });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Spelreeksen' }));
  await flush();
  await click(/Verenkelen/);
  await flush();
  const run = (await loadMeta()).runs!.verenkelen!;
  expect(run.words).toHaveLength(30);
  await moment();
  await click('Start');
  await click(pairOf(run.words[0])!.vowel);
  await click('Klaar');
  expect((await loadLog())).toHaveLength(1);
  await click('Stoppen');
  fireEvent.click(await screen.findByRole('button', { name: 'Spelreeksen' }));
  await flush();
  await click(/Verenkelen/);
  await flush();
  expect((await loadMeta()).runs!.verenkelen).toEqual(run);
  await moment();
  await click('Verder waar je was');
  expect(screen.getByText(/Woord 2 van/)).toBeTruthy();
});

test('papa judging series writing records no monster attempt', async () => {
  await addDrawing({ id: 'd1', wordId: 'manen', day: '2026-12-24', at: 1, png: new Blob(['png'], { type: 'image/png' }), reviewed: false, series: 'verenkelen', run: 7 });
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  render(<PapaReview onChanged={() => {}} />);
  await flush();
  await moment();
  await click('Niet goed');
  await flush();
  const log = await loadLog();
  expect(log).toEqual([expect.objectContaining({ mission: 'reeks', judge: 'papa', series: 'verenkelen', run: 7, ref: 'd1' })]);
  expect(replay(log).monsters.size).toBe(0);
});

test('a backup keeps series answers and runs', async () => {
  await saveMeta({ name: 'Sam', introSeen: true, runs: { verenkelen: RUN } });
  await addAttempt(answered(1)[0]);
  const data = parseBackup(await exportBackup());
  expect(data.attempts).toHaveLength(1);
  expect(data.meta.runs!.verenkelen).toEqual(RUN);
});

test('papa can record the plurals and the rules', async () => {
  render(<PapaRecordings name="Sam" />);
  await flush();
  expect(screen.getByText('scholen')).toBeTruthy();
  expect(screen.getByText(/lange klank met één letter/)).toBeTruthy();
});

test('choosing covers 25 words', () => expect(CHOOSE_SIZE).toBe(25));

test('a double tap on the menu does not skip the rule', async () => {
  render(<Harness />);
  await flush();
  await click('Start');
  expect(screen.queryByText('Woord 1 van 30')).toBeNull();
});

test('papa sees only words that were wrong the last time', async () => {
  const one = (run: number, correct: boolean, wordId: string): Attempt => ({ ...answered(1)[0], run, correct, wordId });
  const log = [one(1, false, 'manen'), one(1, false, 'ramen'), one(2, true, 'manen')];
  render(<Papa meta={{ name: 'Sam', introSeen: true }} log={log} onChanged={() => {}} onBack={() => {}} />);
  await flush();
  expect(screen.getByText('Nog moeilijk: ramen')).toBeTruthy();
});

async function finishOn(day: Date, start: Attempt[]) {
  const shift = day.getTime() - Date.now();
  const real = Date.now.bind(Date);
  const clock = vi.spyOn(Date, 'now').mockImplementation(() => real() + shift);
  render(<Harness start={start} />);
  await flush();
  await moment();
  await click('Verder waar je was');
  fireEvent.pointerDown(screen.getByLabelText('Schrijfvlak'), { pointerType: 'pen', pointerId: 1 });
  await flush();
  await click('Kijk na');
  await moment();
  await click('Juist');
  await screen.findByText('Reeks klaar!');
  clock.mockRestore();
}

/** an earlier finished run of the same series, on 10 January 2027 */
const earlier = (wrong: number): Attempt[] => answered(30).map((t, i) => ({ ...t, day: '2027-01-10', run: 6, correct: i >= wrong }));
const current = () => answered(29).map((t) => ({ ...t, day: '2027-01-10' }));

test('a better run of the same day adds only the difference', async () => {
  await finishOn(new Date(2027, 0, 10, 12), [...earlier(10), ...current()]);
  expect(screen.getByText('30 van 30 juist: 10 punten erbij.')).toBeTruthy();
});

test('a run that is no better says the best score already counts', async () => {
  await finishOn(new Date(2027, 0, 10, 12), [...earlier(0), ...current()]);
  expect(screen.getByText('30 van 30 juist. Je beste score van vandaag telt al.')).toBeTruthy();
});

test('from home: the Flitsmissie starts with the words papa pasted', async () => {
  await saveMeta({ name: 'Sam', introSeen: true });
  await saveWord({ id: 'fiets', text: 'fiets', addedAt: 1 });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Spelreeksen' }));
  await flush();
  expect(screen.getByText('30 woorden per reeks, 15 in de Flitsmissie. De punten komen op het einde.')).toBeTruthy();
  await click(/Flitsmissie/);
  await flush();
  const run = (await loadMeta()).runs!.flits!;
  expect(run.words).toHaveLength(15);
  expect(run.words[0]).toBe('fiets');
  expect(screen.getByRole('heading', { name: 'Flitsmissie' })).toBeTruthy();
});

test('papa sees the flits results out of 15 and can record the weetwoorden', async () => {
  const { unmount } = render(<Papa meta={{ name: 'Sam', introSeen: true }} log={[]} onChanged={() => {}} onBack={() => {}} />);
  await flush();
  expect(screen.getByText('Flitsmissie: 0 keer uitgespeeld, beste 0 van 15')).toBeTruthy();
  unmount();
  render(<PapaRecordings name="Sam" />);
  await flush();
  expect(screen.getByText('kauwgom')).toBeTruthy();
});

test('the papahoek shows the version of the app', async () => {
  render(<Papa meta={{ name: 'Sam', introSeen: true }} log={[]} onChanged={() => {}} onBack={() => {}} />);
  await flush();
  expect(screen.getByText(`Versie ${pkg.version}`)).toBeTruthy();
});
