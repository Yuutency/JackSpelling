// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Recorder } from './Recorder';
import { startRecording } from '../audio/record';
import { deleteRecording, saveRecording } from '../store/db';

vi.mock('../audio/record', () => ({ startRecording: vi.fn() }));
vi.mock('../audio/say', () => ({ say: vi.fn(), stopSaying: vi.fn() }));
vi.mock('../store/db', () => ({ saveRecording: vi.fn(async () => {}), deleteRecording: vi.fn(async () => {}) }));

const sound = new Blob(['x']);
const stop = vi.fn(async () => sound);
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(startRecording).mockResolvedValue({ stop });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const click = async (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
  await act(async () => {});
};

test('record, stop, listen and erase', async () => {
  const onChange = vi.fn();
  render(<Recorder text="maan" recorded={false} onChange={onChange} />);
  await click('Opnemen');
  await click('Stop');
  expect(saveRecording).toHaveBeenCalledWith('maan', sound);
  expect(onChange).toHaveBeenCalled();
  cleanup();
  render(<Recorder text="maan" recorded onChange={onChange} />);
  expect(screen.getByRole('button', { name: 'Luisteren' })).toBeTruthy();
  await click('Wissen');
  expect(deleteRecording).toHaveBeenCalledWith('maan');
});

test('a refused microphone is explained', async () => {
  vi.mocked(startRecording).mockRejectedValue(new Error('NotAllowedError'));
  render(<Recorder text="maan" recorded={false} onChange={() => {}} />);
  await click('Opnemen');
  expect(screen.getByText('De microfoon werkt niet. Geef toestemming in Chrome.')).toBeTruthy();
});

test('recording stops by itself after 15 seconds', async () => {
  vi.useFakeTimers();
  render(<Recorder text="maan" recorded={false} onChange={() => {}} />);
  await click('Opnemen');
  await act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
  expect(stop).toHaveBeenCalledTimes(1);
  expect(saveRecording).toHaveBeenCalled();
});

test('leaving while recording releases the microphone and saves nothing', async () => {
  const view = render(<Recorder text="maan" recorded={false} onChange={() => {}} />);
  await click('Opnemen');
  await act(async () => { view.unmount(); });
  expect(stop).toHaveBeenCalled();
  expect(saveRecording).not.toHaveBeenCalled();
});
