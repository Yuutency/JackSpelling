// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { loadNewVersion } from './update';

afterEach(() => vi.unstubAllGlobals());

function worker() {
  const listeners: (() => void)[] = [];
  return {
    state: 'installed',
    postMessage: vi.fn(),
    addEventListener: (_: string, l: () => void) => listeners.push(l),
    to(state: string) { this.state = state; listeners.forEach((l) => l()); },
  };
}

function setup(registration: unknown) {
  const reload = vi.fn();
  vi.stubGlobal('location', { reload });
  vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => registration } });
  return reload;
}

test('a waiting version is activated and the page reloads', async () => {
  const waiting = worker();
  const reload = setup({ update: async () => {}, waiting, installing: null });
  expect(await loadNewVersion()).toBe('nieuw');
  expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
  expect(reload).not.toHaveBeenCalled();
  waiting.to('activated');
  expect(reload).toHaveBeenCalled();
});

test('a version still downloading is waited for', async () => {
  const installing = worker();
  installing.state = 'installing';
  setup({ update: async () => {}, waiting: null, installing });
  const result = loadNewVersion();
  await new Promise((r) => setTimeout(r, 0));
  expect(installing.postMessage).not.toHaveBeenCalled();
  installing.to('installed');
  expect(await result).toBe('nieuw');
  expect(installing.postMessage).toHaveBeenCalled();
});

test('nothing new', async () => {
  const reload = setup({ update: async () => {}, waiting: null, installing: null });
  expect(await loadNewVersion()).toBe('actueel');
  expect(reload).not.toHaveBeenCalled();
});

test('without internet, or a failed download, nothing changes', async () => {
  setup({ update: async () => { throw new Error('offline'); } });
  expect(await loadNewVersion()).toBe('mislukt');
  const installing = worker();
  installing.state = 'installing';
  setup({ update: async () => {}, waiting: null, installing });
  const result = loadNewVersion();
  await new Promise((r) => setTimeout(r, 0));
  installing.to('redundant');
  expect(await result).toBe('mislukt');
});

test('without an installed copy a plain reload is the newest version', async () => {
  const reload = setup(undefined);
  expect(await loadNewVersion()).toBe('nieuw');
  expect(reload).toHaveBeenCalled();
});
