import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { pickVoice, speak, speechFailed } from './speak';

const v = (lang: string) => ({ lang, name: lang }) as SpeechSynthesisVoice;

describe('pickVoice', () => {
  test('prefers nl-BE', () => expect(pickVoice([v('en-US'), v('nl-NL'), v('nl-BE')])!.lang).toBe('nl-BE'));
  test('accepts nl_BE', () => expect(pickVoice([v('nl-NL'), v('nl_BE')])!.lang).toBe('nl_BE'));
  test('falls back to nl-NL', () => expect(pickVoice([v('nl'), v('nl-NL')])!.lang).toBe('nl-NL'));
  test('no Dutch voice gives null', () => expect(pickVoice([v('en-US')])).toBeNull());
});

describe('speak', () => {
  let voices: SpeechSynthesisVoice[];
  let listeners: (() => void)[];
  let spoken: any[];
  let finish: boolean;

  beforeEach(() => {
    voices = [v('nl-BE')];
    listeners = [];
    spoken = [];
    finish = true;
    vi.useFakeTimers();
    vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
    vi.stubGlobal('speechSynthesis', {
      getVoices: () => voices,
      addEventListener: (_: string, fn: () => void) => listeners.push(fn),
      removeEventListener: () => {},
      cancel: () => {},
      speak: (u: any) => {
        spoken.push(u);
        if (finish) setTimeout(() => u.onend(), 500);
      },
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test('reads with the Dutch voice, slowly', async () => {
    const result = speak('maan');
    await vi.advanceTimersByTimeAsync(500);
    expect(await result).toBe('spoken');
    expect(spoken[0]).toMatchObject({ text: 'maan', voice: voices[0], rate: 0.8 });
  });

  test('waits for voiceschanged when the list is empty', async () => {
    voices = [];
    const result = speak('maan');
    voices = [v('nl-BE')];
    listeners.forEach((fn) => fn());
    await vi.advanceTimersByTimeAsync(500);
    expect(await result).toBe('spoken');
  });

  test('resolves when onend never fires', async () => {
    finish = false;
    const result = speak('maan');
    await vi.advanceTimersByTimeAsync(4000);
    expect(await result).toBe('spoken');
  });

  test('an error is not "spoken" and is remembered until speech works again', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    });
    finish = false;
    const failing = speak('maan');
    await vi.advanceTimersByTimeAsync(0);
    spoken[0].onerror({ error: 'synthesis-failed' });
    expect(await failing).toBe('failed');
    expect(speechFailed()).toBe(true);
    finish = true;
    const working = speak('maan');
    await vi.advanceTimersByTimeAsync(500);
    await working;
    expect(speechFailed()).toBe(false);
  });

  test('being interrupted is not remembered as a failure', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn(), removeItem: vi.fn() });
    finish = false;
    const result = speak('maan');
    await vi.advanceTimersByTimeAsync(0);
    spoken[0].onerror({ error: 'interrupted' });
    expect(await result).toBe('failed');
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });

  test('without a Dutch voice resolves no-voice', async () => {
    voices = [v('en-US')];
    expect(await speak('maan')).toBe('no-voice');
    expect(spoken).toEqual([]);
  });

  test('without speech support resolves no-voice', async () => {
    vi.stubGlobal('speechSynthesis', undefined);
    expect(await speak('maan')).toBe('no-voice');
  });
});
