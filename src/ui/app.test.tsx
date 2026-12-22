// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from './App';
import { addAttempt, loadMeta, replaceAll, emptyData, saveMeta } from '../store/db';
import { dayKey } from '../rules/progress';

vi.mock('../audio/speak', () => ({ LOCK_MS: 2000 }));
vi.mock('../audio/say', () => ({ say: vi.fn(async () => 'spoken'), sayAll: vi.fn(async () => 'spoken'), stopSaying: vi.fn(), BIJNA: 'Bijna! Luister nog eens', SCHRIJF: 'Schrijf het woord dat je hoort.' }));
const persist = vi.fn(async () => true);
beforeEach(async () => {
  Object.defineProperty(navigator, 'storage', { value: { persist }, configurable: true });
  await replaceAll(emptyData());
});
afterEach(cleanup);

const click = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));

test('first start: name, intro, home, and it is remembered', async () => {
  render(<App />);
  fireEvent.input(await screen.findByLabelText('Hoe heet jij, agent?'), { target: { value: 'Sam' } });
  await click('Verder');
  for (let i = 1; i < 8; i++) await click('Verder');
  await click('Start mijn eerste training');
  expect(await screen.findByText('Woordagent Sam')).toBeTruthy();
  expect(await loadMeta()).toEqual({ name: 'Sam', introSeen: true });
  expect(persist).toHaveBeenCalled();
});

test('Start missie shows the first word', async () => {
  await saveMeta({ name: 'Sam', introSeen: true });
  render(<App />);
  await click('Start missie');
  expect(await screen.findByText('Woord 1 van 10')).toBeTruthy();
});

test('saved attempts show on the home screen', async () => {
  await saveMeta({ name: 'Sam', introSeen: true });
  await addAttempt({ at: 0, day: dayKey(new Date()), wordId: 'maan', mission: 'klankspringen', correct: true, judge: 'app', kind: 'monster' });
  render(<App />);
  expect(await screen.findByText('1 monster')).toBeTruthy();
});

test('the next day the app offers a new mission when it comes back into view', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 22, 18));
  await saveMeta({ name: 'Sam', introSeen: true });
  for (let i = 0; i < 3; i++) {
    await addAttempt({ at: 0, day: '2026-12-22', wordId: `s${i}`, mission: 'schrijven', correct: true, judge: 'self', kind: 'oefen' });
  }
  for (let i = 0; i < 10; i++) {
    await addAttempt({ at: 0, day: '2026-12-22', wordId: `w${i}`, mission: 'klankspringen', correct: true, judge: 'app', kind: 'oefen' });
  }
  render(<App />);
  expect(await screen.findByText('Zaak gesloten voor vandaag!')).toBeTruthy();
  vi.setSystemTime(new Date(2026, 11, 23, 18));
  fireEvent(document, new Event('visibilitychange'));
  expect(await screen.findByRole('button', { name: 'Start missie' })).toBeTruthy();
  vi.useRealTimers();
});

test('a rank reached through papa is celebrated once on the home screen', async () => {
  await saveMeta({ name: 'Sam', introSeen: true });
  for (let i = 0; i < 35; i++) {
    await addAttempt({ at: 0, day: '2026-12-01', wordId: `w${i}`, mission: 'klankspringen', correct: true, judge: 'app', kind: 'oefen' });
  }
  render(<App />);
  expect(await screen.findByText('Nieuwe rang: Klankridder!')).toBeTruthy();
  await click('Verder');
  expect(await screen.findByText('Woordagent Sam')).toBeTruthy();
  expect((await loadMeta()).celebrated).toBe('Klankridder');
});
