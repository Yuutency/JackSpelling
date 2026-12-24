// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Papa } from './Papa';
import { HoldButton } from './HoldButton';
import { needsBackup } from '../store/backup';
import { loadLog, loadMeta, replaceAll, emptyData, type Meta } from '../store/db';
import { hasDutchVoice, speechFailed } from '../audio/speak';
import type { Attempt } from '../rules/types';

vi.mock('../audio/say', () => ({ say: vi.fn(), stopSaying: vi.fn(), PHRASES: [] }));
vi.mock('../audio/speak', () => ({ forgetSpeechFailure: () => localStorage.removeItem('woordagent-stem-mislukt'), speechFailed: vi.fn(() => false), hasDutchVoice: vi.fn(async () => true), speak: vi.fn(), LOCK_MS: 2000 }));

const a = (wordId: string, correct = true, kind: Attempt['kind'] = 'monster', day = '2026-12-22'): Attempt => ({
  at: 0, day, wordId, mission: 'klankspringen', correct, judge: 'app', kind,
});
const meta: Meta = { name: 'Sam', introSeen: true };
const log = [a('maan'), a('maan', false, 'oefen'), a('man'), a('man', false, 'extra')];
let downloads: string[];

beforeEach(async () => {
  await replaceAll({ ...emptyData(), meta, attempts: log });
  downloads = [];
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push(this.download);
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const tab = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const show = (onChanged = vi.fn(), open = 'Back-up') => {
  render(<Papa meta={meta} log={log} onChanged={onChanged} onBack={() => {}} />);
  tab(open);
};
const choose = (content: string) => {
  const input = screen.getByLabelText('Back-up terugzetten') as HTMLInputElement;
  Object.defineProperty(input, 'files', { value: [{ text: async () => content }], configurable: true });
  fireEvent.change(input);
};

test('opens after holding 3 seconds, not after 1', () => {
  vi.useFakeTimers();
  const onHold = vi.fn();
  render(<HoldButton onHold={onHold}>Papa</HoldButton>);
  const b = screen.getByRole('button', { name: 'Papa' });
  fireEvent.pointerDown(b);
  act(() => { vi.advanceTimersByTime(1000); });
  fireEvent.pointerUp(b);
  act(() => { vi.advanceTimersByTime(5000); });
  expect(onHold).not.toHaveBeenCalled();
  fireEvent.pointerDown(b);
  act(() => { vi.advanceTimersByTime(3000); });
  expect(onHold).toHaveBeenCalledTimes(1);
});

test('shows share correct overall and per word, without extra attempts', () => {
  show(vi.fn(), 'Resultaten');
  expect(screen.getByText('2 van 3 juist (67%)')).toBeTruthy();
  expect(screen.getByRole('row', { name: 'maan 1 van 2' })).toBeTruthy();
  expect(screen.getByRole('row', { name: 'man 1 van 1' })).toBeTruthy();
});

test('export downloads a dated file and remembers it', async () => {
  const onChanged = vi.fn();
  show(onChanged);
  fireEvent.click(screen.getByRole('button', { name: 'Back-up maken' }));
  await waitFor(() => expect(onChanged).toHaveBeenCalled());
  expect(downloads[0]).toMatch(/^woordagent-\d{4}-\d{2}-\d{2}\.json$/);
  expect((await loadMeta()).lastExport).toMatch(/^\d{4}-/);
});

const backup = JSON.stringify({ app: 'woordagent', version: 1, meta, attempts: [a('kaas')] });

test('import asks to confirm, exports first, then replaces', async () => {
  const confirm = vi.fn(() => true);
  vi.stubGlobal('confirm', confirm);
  const onChanged = vi.fn();
  show(onChanged);
  choose(backup);
  await waitFor(() => expect(onChanged).toHaveBeenCalled());
  expect(confirm).toHaveBeenCalled();
  expect(downloads).toHaveLength(1);
  expect((await loadLog()).map((t) => t.wordId)).toEqual(['kaas']);
});

test('import that is not confirmed changes nothing', async () => {
  const confirm = vi.fn(() => false);
  vi.stubGlobal('confirm', confirm);
  show();
  choose(backup);
  await waitFor(() => expect(confirm).toHaveBeenCalled());
  expect(await loadLog()).toHaveLength(4);
});

test('a bad file shows why and changes nothing', async () => {
  show();
  choose('kapot');
  expect(await screen.findByText('Dit bestand kan niet gelezen worden.')).toBeTruthy();
  expect(await loadLog()).toHaveLength(4);
});

const wipe = () => fireEvent.click(screen.getByRole('button', { name: 'Alles wissen' }));

test('wipe asks to confirm, makes a backup first, then erases progress and name', async () => {
  const confirm = vi.fn(() => true);
  vi.stubGlobal('confirm', confirm);
  const removeItem = vi.fn();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem });
  const onChanged = vi.fn();
  show(onChanged);
  wipe();
  await waitFor(() => expect(onChanged).toHaveBeenCalled());
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining('gewist'));
  expect(downloads).toHaveLength(1);
  expect(await loadLog()).toEqual([]);
  expect(await loadMeta()).toEqual({ name: '', introSeen: false });
  expect(removeItem).toHaveBeenCalledWith('woordagent-stem-mislukt');
});

test('wipe that is not confirmed changes nothing', async () => {
  vi.stubGlobal('confirm', vi.fn(() => false));
  show();
  wipe();
  expect(await loadLog()).toHaveLength(4);
  expect(downloads).toHaveLength(0);
});

test('warns when there is no Dutch voice', async () => {
  vi.mocked(hasDutchVoice).mockResolvedValueOnce(false);
  show();
  expect(await screen.findByText(/Geen Nederlandse stem/)).toBeTruthy();
});

test('warns when the voice failed', () => {
  vi.mocked(speechFailed).mockReturnValue(true);
  show();
  expect(screen.getByText(/De stem werkte niet/)).toBeTruthy();
  vi.mocked(speechFailed).mockReturnValue(false);
});

describe('needsBackup', () => {
  const days = (n: number) => Array.from({ length: n }, (_, i) => a('maan', true, 'monster', `2026-12-${10 + i}`));
  test('after 5 play days without a backup', () => {
    expect(needsBackup(meta, days(4))).toBe(false);
    expect(needsBackup(meta, days(5))).toBe(true);
  });
  test('counts only days after the last backup', () => {
    expect(needsBackup({ ...meta, lastExport: '2026-12-12' }, days(6))).toBe(false);
  });
});

test('has a tab for words, recordings and checking', async () => {
  show(vi.fn(), 'Woorden');
  expect(screen.getByLabelText('Woorden plakken, één per regel')).toBeTruthy();
  tab('Opnames');
  expect(await screen.findByText(/ingesproken/)).toBeTruthy();
});

test('a failed wipe is visible on every tab', async () => {
  vi.stubGlobal('confirm', vi.fn(() => true));
  URL.createObjectURL = vi.fn(() => { throw new Error('nee'); });
  show(vi.fn(), 'Resultaten');
  wipe();
  expect(await screen.findByText('Wissen is niet gelukt.')).toBeTruthy();
});

test('the papahoek can look for a new version', async () => {
  render(<Papa meta={{ name: 'Sam', introSeen: true }} log={[]} onChanged={() => {}} onBack={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Nieuwe versie laden' }));
  // jsdom has no service worker, so this is the reload path
  expect(await screen.findByText('De nieuwe versie wordt geladen…')).toBeTruthy();
});
