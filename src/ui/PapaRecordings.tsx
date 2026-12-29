import { useEffect, useState } from 'preact/hooks';
import { PHRASES } from '../audio/say';
import { PAIRS, RULES, SERIES } from '../data/pairs';
import { WEETWOORDEN } from '../data/weetwoorden';
import { WORDS } from '../data/words';
import { listRecordings, loadWords } from '../store/db';
import { introBlocks } from './intro';
import { Recorder } from './Recorder';

export function PapaRecordings({ name }: { name: string }) {
  const [recorded, setRecorded] = useState<string[]>([]);
  const [own, setOwn] = useState<string[]>([]);
  // the order is fixed when the tab opens, so rows do not jump while recording
  const [atOpen, setAtOpen] = useState<Set<string> | null>(null);

  useEffect(() => void (async () => {
    const keys = await listRecordings();
    setOwn((await loadWords()).map((w) => w.text));
    setRecorded(keys);
    setAtOpen(new Set(keys));
  })(), []);
  if (!atOpen) return null;

  const words = [...new Set([...own, ...WORDS.map((w) => w.text), ...PAIRS.map((p) => p.plural), ...WEETWOORDEN])];
  const sentences = [...introBlocks(name).map((b) => b.join(' ')), ...PHRASES, ...SERIES.map((s) => RULES[s])];
  const items = [...words.filter((w) => !atOpen.has(w)), ...words.filter((w) => atOpen.has(w)), ...sentences];
  const done = items.filter((t) => recorded.includes(t)).length;

  return (
    <div class="panel">
      <p>{`${done} van ${items.length} ingesproken`}</p>
      <ul class="words">
        {items.map((text) => (
          <li key={text}>
            <span class="text">{text}</span>
            <Recorder text={text} recorded={recorded.includes(text)} onChange={() => void listRecordings().then(setRecorded)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
