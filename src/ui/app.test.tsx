// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from './App';
import { addAttempt, loadMeta, replaceAll, saveMeta } from '../store/db';
import { dayKey } from '../rules/progress';

vi.mock('../audio/speak', () => ({ speak: vi.fn(async () => 'spoken'), LOCK_MS: 2000 }));
const persist = vi.fn(async () => true);
beforeEach(async () => {
  Object.defineProperty(navigator, 'storage', { value: { persist }, configurable: true });
  await replaceAll({ name: '', introSeen: false }, []);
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
  expect(await screen.findByText('1 monsters')).toBeTruthy();
});
