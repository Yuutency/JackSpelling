export const LOCK_MS = 2000;
const MAX_MS = 4000;
const VOICE_WAIT_MS = 1500;

export function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const lang = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase();
  return (
    voices.find((v) => lang(v) === 'nl-be') ??
    voices.find((v) => lang(v) === 'nl-nl') ??
    voices.find((v) => lang(v).startsWith('nl')) ??
    null
  );
}

function loadVoices(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      synth.removeEventListener('voiceschanged', done);
      resolve(synth.getVoices());
    };
    const timer = setTimeout(done, VOICE_WAIT_MS);
    synth.addEventListener('voiceschanged', done);
  });
}

export async function hasDutchVoice(): Promise<boolean> {
  const synth = globalThis.speechSynthesis;
  return !!synth && !!pickVoice(await loadVoices(synth));
}

const FAILED_KEY = 'woordagent-stem-mislukt';

export const forgetSpeechFailure = () => globalThis.localStorage?.removeItem(FAILED_KEY);

export const speechFailed = () => !!globalThis.localStorage?.getItem(FAILED_KEY);

export async function speak(text: string): Promise<'spoken' | 'failed' | 'no-voice'> {
  const synth = globalThis.speechSynthesis;
  if (!synth) return 'no-voice';
  const voice = pickVoice(await loadVoices(synth));
  if (!voice) return 'no-voice';

  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang.replace('_', '-');
  utterance.rate = 0.8;
  return new Promise((resolve) => {
    const done = (result: 'spoken' | 'failed') => {
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => done('spoken'), MAX_MS);
    utterance.onend = () => {
      globalThis.localStorage?.removeItem(FAILED_KEY);
      done('spoken');
    };
    utterance.onerror = (e) => {
      // cut off by the next word: not a broken voice
      if (e.error !== 'interrupted' && e.error !== 'canceled') globalThis.localStorage?.setItem(FAILED_KEY, '1');
      done('failed');
    };
    synth.speak(utterance);
  });
}
