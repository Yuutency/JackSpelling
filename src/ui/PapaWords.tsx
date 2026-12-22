import { useEffect, useRef, useState } from 'preact/hooks';
import { parseWords } from '../data/parseWords';
import { WORDS } from '../data/words';
import type { CustomWord, Length } from '../rules/types';
import { deleteWord, listRecordings, loadWords, saveWord } from '../store/db';
import { Recorder } from './Recorder';

export function PapaWords({ onChanged }: { onChanged: () => void }) {
  const [words, setWords] = useState<CustomWord[]>([]);
  const [recorded, setRecorded] = useState<string[]>([]);
  const [text, setText] = useState('');
  /** lang or kort chosen, vowel not tapped yet */
  const [choosing, setChoosing] = useState<{ id: string; answer: Length } | null>(null);

  async function load() {
    setWords(await loadWords());
    setRecorded(await listRecordings());
  }
  useEffect(() => void load(), []);

  async function changed() {
    await load();
    onChanged();
  }

  // one paste after the other: a second tap must not re-add what the first is still saving
  const adding = useRef(Promise.resolve());
  const add = () => {
    const pasted = text;
    adding.current = adding.current.then(() => save(pasted)).catch(() => {});
  };

  async function save(pasted: string) {
    const known = new Set((await loadWords()).map((w) => w.id));
    let at = Date.now();
    for (const id of parseWords(pasted)) if (!known.has(id)) await saveWord({ id, text: id, addedAt: at++ });
    setText('');
    await changed();
  }

  async function set(word: CustomWord, answer?: Length, vowel?: [number, number]) {
    const { answer: _a, vowel: _v, ...plain } = word;
    await saveWord(answer && vowel ? { ...plain, answer, vowel } : plain);
    setChoosing(null);
    await changed();
  }

  async function remove(id: string) {
    if (!confirm(`"${id}" uit de lijst halen? Het monster blijft in het elftal.`)) return;
    await deleteWord(id);
    await changed();
  }

  return (
    <div class="panel">
      <label for="paste">Woorden plakken, één per regel</label>
      <textarea id="paste" rows={5} value={text} onInput={(e) => setText(e.currentTarget.value)} />
      <button class="primary" onClick={add}>Toevoegen</button>
      <ul class="words">
        {words.map((w) => (
          <li key={w.id}>
            <strong>{w.text}</strong>
            {WORDS.some((b) => b.id === w.id) ? (
              <span>al in de app</span>
            ) : (
              <span class="row">
                <button aria-label={`${w.id} lang`} class={w.answer === 'lang' ? 'primary' : ''} onClick={() => setChoosing({ id: w.id, answer: 'lang' })}>lang</button>
                <button aria-label={`${w.id} kort`} class={w.answer === 'kort' ? 'primary' : ''} onClick={() => setChoosing({ id: w.id, answer: 'kort' })}>kort</button>
                <button aria-label={`${w.id} geen`} class={w.answer ? '' : 'primary'} onClick={() => void set(w)}>geen</button>
              </span>
            )}
            {choosing?.id === w.id && (
              <span class="row">
                <span>Welke klinker?</span>
                {[...w.text.matchAll(/[aeiouàáâäèéêëìíîïòóôöùúûü]+/g)].map((m) => (
                  <button key={m.index} onClick={() => void set(w, choosing.answer, [m.index, m.index + m[0].length])}>{m[0]}</button>
                ))}
              </span>
            )}
            <Recorder text={w.text} recorded={recorded.includes(w.text)} onChange={() => void load()} />
            <button aria-label={`${w.id} verwijderen`} onClick={() => void remove(w.id)}>Verwijderen</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
