// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Schrijven } from './Schrijven';
import { Mission } from './Mission';
import { say, sayAll } from '../audio/say';
import { addDrawing } from '../store/db';
import { WORDS } from '../data/words';
import { replay } from '../rules/progress';
import type { Item } from '../rules/round';
import type { Attempt, Drawing } from '../rules/types';

vi.mock('../audio/say', () => ({
  say: vi.fn(async () => 'spoken'), sayAll: vi.fn(async () => 'spoken'), stopSaying: vi.fn(),
  BIJNA: 'Bijna!', SCHRIJF: 'Schrijf het woord dat je hoort.',
}));
vi.mock('../audio/speak', () => ({ LOCK_MS: 2000 }));
vi.mock('../store/db', () => ({ addDrawing: vi.fn(async () => {}) }));

const item = (id: string): Item => ({ word: WORDS.find((w) => w.id === id)!, spoken: true, kind: 'monster' });
let saved: Attempt[];
let drawings: Drawing[];

beforeEach(() => {
  saved = [];
  drawings = [];
  vi.mocked(say).mockReset().mockResolvedValue('spoken');
  vi.mocked(sayAll).mockReset().mockResolvedValue('spoken');
  vi.mocked(addDrawing).mockReset().mockImplementation(async (d) => void drawings.push(d));
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
  HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new Blob(['png'], { type: 'image/png' })); };
});
afterEach(cleanup);

function Harness({ items, onFinish = () => {}, onStop = () => {} }: { items: Item[]; onFinish?: () => void; onStop?: () => void }) {
  const [log, setLog] = useState<Attempt[]>([]);
  return (
    <Schrijven items={items} progress={replay(log)} onFinish={onFinish} onStop={onStop}
      record={async (a) => { saved.push(a); setLog((l) => [...l, a]); }} />
  );
}

const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
// Preact runs effects a little later
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 50)); });
const click = async (name: string) => { fireEvent.click(button(name)); await flush(); };
const moment = () => act(async () => { await new Promise((r) => setTimeout(r, 420)); });
const draw = async () => {
  const pad = screen.getByLabelText('Schrijfvlak');
  fireEvent.pointerDown(pad, { pointerType: 'pen', pointerId: 1, clientX: 5, clientY: 5 });
  fireEvent.pointerMove(pad, { pointerType: 'pen', pointerId: 1, clientX: 50, clientY: 20 });
  fireEvent.pointerUp(pad, { pointerType: 'pen', pointerId: 1 });
  await flush();
};

test('the word is heard, not shown', async () => {
  const { container } = render(<Harness items={[item('maan')]} />);
  await flush();
  expect(sayAll).toHaveBeenCalledWith(['Schrijf het woord dat je hoort.', 'maan']);
  expect(container.textContent).not.toContain('maan');
});

test('Kijk na waits for ink, then shows the word', async () => {
  const { container } = render(<Harness items={[item('maan')]} />);
  await flush();
  expect(button('Kijk na').disabled).toBe(true);
  await draw();
  await click('Kijk na');
  expect(container.querySelector('.word')!.textContent).toBe('maan');
});

test('Wis clears the pad', async () => {
  render(<Harness items={[item('maan')]} />);
  await flush();
  await draw();
  await click('Wis');
  expect(button('Kijk na').disabled).toBe(true);
});

test.each([['Juist', true], ['Nog oefenen', false]])('%s stores one attempt and one drawing with the same id', async (name, correct) => {
  const onFinish = vi.fn();
  render(<Harness items={[item('maan')]} onFinish={onFinish} />);
  await flush();
  await draw();
  await click('Kijk na');
  await moment();
  const choice = button(name);
  fireEvent.click(choice);
  fireEvent.click(choice);
  await flush();
  expect(saved).toHaveLength(1);
  expect(drawings).toHaveLength(1);
  expect(saved[0]).toMatchObject({ wordId: 'maan', mission: 'schrijven', judge: 'self', correct, ref: drawings[0].id });
  expect(onFinish).toHaveBeenCalled();
});

test('closing while drawing records nothing, Stoppen leaves', async () => {
  const onStop = vi.fn();
  render(<Harness items={[item('maan')]} onStop={onStop} />);
  await flush();
  await draw();
  await click('Stoppen');
  expect(onStop).toHaveBeenCalled();
  expect(saved).toEqual([]);
  expect(drawings).toEqual([]);
});

test('without any voice the word can be skipped', async () => {
  vi.mocked(say).mockResolvedValue('no-voice');
  vi.mocked(sayAll).mockResolvedValue('no-voice');
  render(<Harness items={[item('maan'), item('man')]} />);
  await flush();
  expect(screen.getByText('Geen stem: vraag papa om de woorden in te spreken.')).toBeTruthy();
  await click('Dit woord overslaan');
  expect(screen.getByText('Woord 2 van 2')).toBeTruthy();
  expect(saved).toEqual([]);
});

test('after Klankspringen comes writing, then Zaak gesloten', async () => {
  render(<Mission items={[]} planWriting={() => [item('maan')]} progress={replay([])} record={async () => {}} onExtra={() => {}} onDone={() => {}} />);
  await flush();
  expect(screen.getByText('Schrijfmissie')).toBeTruthy();
  await draw();
  await click('Kijk na');
  await moment();
  await click('Juist');
  expect(screen.getByText('Zaak gesloten')).toBeTruthy();
});

test('a double tap on Kijk na does not judge', async () => {
  render(<Harness items={[item('maan')]} />);
  await flush();
  await draw();
  await click('Kijk na');
  await click('Nog oefenen');
  expect(saved).toEqual([]);
});

test('an interrupted word is not reported as a missing voice', async () => {
  vi.mocked(sayAll).mockResolvedValue('interrupted');
  render(<Harness items={[item('maan')]} />);
  await flush();
  expect(screen.queryByRole('button', { name: 'Dit woord overslaan' })).toBeNull();
});

test('a tap leaves a dot and counts as ink', async () => {
  render(<Harness items={[item('maan')]} />);
  await flush();
  fireEvent.pointerDown(screen.getByLabelText('Schrijfvlak'), { pointerType: 'pen', pointerId: 1 });
  await flush();
  expect(button('Kijk na').disabled).toBe(false);
});
