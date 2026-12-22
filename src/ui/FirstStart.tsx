import { useEffect, useState } from 'preact/hooks';
import { say, stopSaying } from '../audio/say';
import { introBlocks } from './intro';

interface Props {
  /** known name: replay of the explanation */
  name?: string;
  onDone: (name: string) => void;
}

export function FirstStart({ name: known, onDone }: Props) {
  const [typed, setTyped] = useState('');
  const [name, setName] = useState(known ?? '');
  const [index, setIndex] = useState(0);
  const blocks = introBlocks(name);
  const text = blocks[index].join(' ');

  useEffect(() => () => stopSaying(), []);
  useEffect(() => {
    if (name) void say(text);
  }, [text, name]);

  if (!name) {
    return (
      <form class="screen" onSubmit={(e) => { e.preventDefault(); setName(typed.trim()); }}>
        <label class="big" for="name">Hoe heet jij, agent?</label>
        <input id="name" value={typed} maxLength={20} autocomplete="off" onInput={(e) => setTyped(e.currentTarget.value)} />
        <button class="primary" type="submit">Verder</button>
      </form>
    );
  }

  const last = index === blocks.length - 1;
  return (
    <div class="screen">
      <div class="big">{blocks[index].map((line) => <p key={line}>{line}</p>)}</div>
      <div class="row">
        {known && !last && <button onClick={() => onDone(name)}>Sluiten</button>}
        <button onClick={() => void say(text)}>Nog eens horen</button>
        <button class="primary" onClick={() => (last ? onDone(name) : setIndex(index + 1))}>
          {last ? (known ? 'Klaar' : 'Start mijn eerste training') : 'Verder'}
        </button>
      </div>
    </div>
  );
}
