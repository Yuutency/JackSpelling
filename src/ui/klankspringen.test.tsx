// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Klankspringen } from './Klankspringen';
import { say, sayAll, stopSaying } from '../audio/say';
import { WORDS } from '../data/words';
import { replay } from '../rules/progress';
import type { Item } from '../rules/round';
import type { Attempt } from '../rules/types';

vi.mock('../audio/speak', () => ({ LOCK_MS: 2000 }));
vi.mock('../audio/say', () => ({ say: vi.fn(async () => 'spoken'), sayAll: vi.fn(async () => 'spoken'), stopSaying: vi.fn(), BIJNA: 'Bijna! Luister nog eens', SCHRIJF: 'Schrijf het woord dat je hoort.' }));

const item = (id: string, spoken = true, kind: Item['kind'] = 'monster'): Item => ({
  word: WORDS.find((w) => w.id === id)!, spoken, kind,
});
let saved: Attempt[];
let finishSpeech: () => void;

beforeEach(() => {
  saved = [];
  vi.useFakeTimers();
  vi.mocked(say).mockReset();
  vi.mocked(say).mockImplementation(() => new Promise((r) => (finishSpeech = () => r('spoken'))));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function Harness({ items, start = [], onDone = () => {} }: { items: Item[]; start?: Attempt[]; onDone?: () => void }) {
  const [log, setLog] = useState(start);
  return (
    <Klankspringen
      items={items}
      progress={replay(log)}
      record={async (a) => { saved.push(a); setLog((l) => [...l, a]); }}
      onExtra={() => {}}
      onDone={onDone}
    />
  );
}

const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });
const hear = async () => { await act(async () => finishSpeech()); await flush(); };
const answer = async (name: 'lang' | 'kort') => {
  fireEvent.click(button(name));
  await flush();
  // Verder only listens after a moment
  await act(async () => { await vi.advanceTimersByTimeAsync(400); });
};

test('marks the target vowel', () => {
  const { container } = render(<Harness items={[item('potloden')]} />);
  expect(container.querySelector('mark')!.textContent).toBe('o');
  expect(container.querySelector('.word')!.textContent).toBe('potloden');
});

test('a spoken word locks the buttons until speech ends', async () => {
  render(<Harness items={[item('maan')]} />);
  expect(button('lang').disabled).toBe(true);
  await hear();
  expect(button('lang').disabled).toBe(false);
});

test('a word to read is locked for 2 seconds and read after the answer', async () => {
  render(<Harness items={[item('maan', false)]} />);
  await act(async () => { await vi.advanceTimersByTimeAsync(1999); });
  expect(button('lang').disabled).toBe(true);
  expect(say).not.toHaveBeenCalled();
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  await answer('lang');
  expect(say).toHaveBeenCalledWith('maan');
});

test('without a Dutch voice the buttons still open after 2 seconds', async () => {
  vi.mocked(say).mockResolvedValue('no-voice');
  render(<Harness items={[item('maan')]} />);
  await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
  expect(button('lang').disabled).toBe(false);
});

test('double tap records one attempt', async () => {
  render(<Harness items={[item('maan')]} />);
  await hear();
  const lang = button('lang');
  fireEvent.click(lang);
  fireEvent.click(lang);
  await flush();
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({ wordId: 'maan', correct: true, kind: 'monster', judge: 'app', mission: 'klankspringen' });
});

test('arrow keys answer too', async () => {
  render(<Harness items={[item('maan')]} />);
  await hear();
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  await flush();
  expect(saved[0].correct).toBe(false);
});

test('a wrong word says Bijna and comes back once, as extra', async () => {
  render(<Harness items={[item('maan')]} />);
  await hear();
  await answer('kort');
  expect(screen.getByText('Bijna! Luister nog eens')).toBeTruthy();
  expect(document.querySelector('.gek')).toBeNull();
  fireEvent.click(button('Verder'));
  await flush();
  await hear();
  await answer('kort');
  fireEvent.click(button('Verder'));
  expect(saved.map((a) => a.kind)).toEqual(['monster', 'extra']);
  expect(screen.getByText('Zaak gesloten')).toBeTruthy();
});

test('the end screen lists new monsters and offers an extra round', async () => {
  const onDone = vi.fn();
  render(<Harness items={[item('maan')]} onDone={onDone} />);
  await hear();
  await answer('lang');
  fireEvent.click(button('Verder'));
  expect(screen.getByText('maan: Gescout')).toBeTruthy();
  expect(button('Nog een ronde (zonder punten)')).toBeTruthy();
  fireEvent.click(button('Klaar'));
  expect(onDone).toHaveBeenCalled();
});

test('reaching a rank shows the celebration', async () => {
  const start: Attempt[] = Array.from({ length: 34 }, (_, i) => ({
    at: 0, day: '2026-12-01', wordId: `w${i}`, mission: 'klankspringen', correct: true, judge: 'app', kind: 'oefen',
  }));
  render(<Harness items={[item('maan')]} start={start} />);
  await hear();
  await answer('lang');
  expect(screen.getByText('Nieuwe rang: Klankridder!')).toBeTruthy();
  expect(screen.getByText('Kies het gezinsspel of de film.')).toBeTruthy();
});

test('says so when saving fails', async () => {
  render(<Klankspringen items={[item('maan')]} progress={replay([])} record={async () => { throw new Error('vol'); }} onExtra={() => {}} onDone={() => {}} />);
  await hear();
  await answer('lang');
  expect(screen.getByText('Bewaren lukt niet. Vraag hulp aan papa.')).toBeTruthy();
});

test('can stop before and after answering', async () => {
  const onDone = vi.fn();
  render(<Harness items={[item('maan'), item('man')]} onDone={onDone} />);
  fireEvent.click(button('Stoppen'));
  await hear();
  await answer('lang');
  fireEvent.click(button('Stoppen'));
  expect(onDone).toHaveBeenCalledTimes(2);
});

test('failed speech keeps the 2 second lock', async () => {
  vi.mocked(say).mockResolvedValue('failed');
  render(<Harness items={[item('maan')]} />);
  await act(async () => { await vi.advanceTimersByTimeAsync(1999); });
  expect(button('lang').disabled).toBe(true);
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  expect(button('lang').disabled).toBe(false);
});

test('cannot replay while the word is still being read', async () => {
  render(<Harness items={[item('maan')]} />);
  expect(button('Nog eens horen').disabled).toBe(true);
  await hear();
  expect(button('Nog eens horen').disabled).toBe(false);
});

test('a wrong answer says Bijna and then the word', async () => {
  render(<Harness items={[item('maan')]} />);
  await hear();
  await answer('kort');
  expect(sayAll).toHaveBeenCalledWith(['Bijna! Luister nog eens', 'maan']);
});

test('Verder and leaving the screen stop the sound', async () => {
  const view = render(<Harness items={[item('maan'), item('man')]} />);
  await hear();
  await answer('lang');
  vi.mocked(stopSaying).mockClear();
  fireEvent.click(button('Verder'));
  expect(stopSaying).toHaveBeenCalled();
  vi.mocked(stopSaying).mockClear();
  await act(async () => { view.unmount(); });
  expect(stopSaying).toHaveBeenCalled();
});

test('an immediate second tap does not skip the feedback', async () => {
  render(<Harness items={[item('maan'), item('man')]} />);
  await hear();
  fireEvent.click(button('lang'));
  await flush();
  fireEvent.click(button('Verder'));
  await flush();
  expect(screen.getByText('Juist!')).toBeTruthy();
  expect(document.querySelector('.gek')).toBeTruthy();
});
