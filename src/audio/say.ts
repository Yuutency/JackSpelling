import { getRecording } from '../store/db';
import { speak } from './speak';

export type Said = 'spoken' | 'failed' | 'no-voice' | 'interrupted';

export const BIJNA = 'Bijna! Luister nog eens';
export const SCHRIJF = 'Schrijf het woord dat je hoort.';
/** fixed sentences papa can record */
export const PHRASES = [BIJNA, SCHRIJF];

const MAX_MS = 15_000;
let turn = 0;
let interrupt: (() => void) | undefined;

export function stopSaying(): void {
  turn += 1;
  interrupt?.();
  interrupt = undefined;
  globalThis.speechSynthesis?.cancel();
}

function playBlob(blob: Blob): Promise<Said> {
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  return new Promise((resolve) => {
    const done = (result: Said) => {
      clearTimeout(timer);
      interrupt = undefined;
      URL.revokeObjectURL(url);
      resolve(result);
    };
    const timer = setTimeout(() => done('spoken'), MAX_MS);
    interrupt = () => {
      audio.pause();
      done('interrupted');
    };
    audio.onended = () => done('spoken');
    audio.onerror = () => done('failed');
    audio.play().catch(() => done('failed'));
  });
}

async function play(text: string, mine: number): Promise<Said> {
  const recording = await getRecording(text).catch(() => undefined);
  if (mine !== turn) return 'interrupted';
  const result = await (recording ? playBlob(recording) : speak(text));
  return mine === turn ? result : 'interrupted';
}

/** one after the other; a newer say or stopSaying ends the list */
export async function sayAll(texts: string[]): Promise<Said> {
  stopSaying();
  const mine = turn;
  let result: Said = 'spoken';
  for (const text of texts) {
    if (mine !== turn) return 'interrupted';
    result = await play(text, mine);
  }
  return mine === turn ? result : 'interrupted';
}

export const say = (text: string) => sayAll([text]);
