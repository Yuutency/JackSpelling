import { useEffect, useRef, useState } from 'preact/hooks';
import { BIJNA, say, sayAll, stopSaying } from '../audio/say';
import { LOCK_MS } from '../audio/speak';
import { dayKey, type Progress, type Rank } from '../rules/progress';
import type { Item } from '../rules/round';
import type { Attempt, Length } from '../rules/types';
import { CaseClosed } from './CaseClosed';
import { Celebration } from './Celebration';
import { Gek } from './Gek';

interface Props {
  items: Item[];
  progress: Progress;
  record: (a: Attempt) => Promise<void>;
  onExtra: () => void;
  onDone: () => void;
  /** more missions follow: called instead of showing the end screen */
  onFinish?: () => void;
  onRank?: (rank: Rank) => void;
}

export function Klankspringen({ items, progress, record, onExtra, onDone, onFinish, onRank }: Props) {
  const [queue, setQueue] = useState(items);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<'juist' | 'bijna' | 'fout-bewaren' | null>(null);
  const [seenRank, setSeenRank] = useState(progress.rank);
  const [start] = useState(progress);
  const answered = useRef(false);
  const answeredAt = useRef(0);
  const item = queue[index];
  useEffect(() => () => stopSaying(), []);

  useEffect(() => {
    if (!item) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unlock = () => live && setOpen(true);
    const wait = () => (timer = setTimeout(unlock, LOCK_MS));
    answered.current = false;
    setOpen(false);
    if (item.spoken) void say(item.word.text).then((r) => (r === 'spoken' ? unlock() : live && wait()));
    else wait();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [index]);

  async function answer(choice: Length) {
    if (!open || answered.current) return;
    answered.current = true;
    const correct = choice === item.word.answer;
    try {
      await record({
        at: Date.now(), day: dayKey(new Date()), wordId: item.word.id,
        mission: 'klankspringen', correct, judge: 'app', kind: item.kind,
      });
    } catch {
      setResult('fout-bewaren');
      return;
    }
    answeredAt.current = Date.now();
    setResult(correct ? 'juist' : 'bijna');
    if (!correct && item.kind !== 'extra') setQueue((q) => [...q, { ...item, kind: 'extra', spoken: true }]);
    if (!correct) void sayAll([BIJNA, item.word.text]);
    else if (!item.spoken) void say(item.word.text);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') void answer('lang');
      if (e.key === 'ArrowRight') void answer('kort');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const celebrate = !!progress.rank && progress.rank !== seenRank;
  useEffect(() => {
    if (!item && !celebrate) onFinish?.();
  }, [item, celebrate]);

  if (celebrate) return <Celebration rank={progress.rank!} onNext={() => { onRank?.(progress.rank!); setSeenRank(progress.rank); }} />;

  if (!item) {
    if (onFinish) return null;
    const changed = [...progress.monsters.values()].filter((m) => start.monsters.get(m.wordId)?.step !== m.step);
    return <CaseClosed changed={changed} onExtra={onExtra} onDone={onDone} />;
  }

  const { text } = item.word;
  // planRound only hands out words with lang/kort, so they have a vowel
  const vowel = item.word.vowel!;
  return (
    <div class="screen">
      <p>Woord {index + 1} van {queue.length}</p>
      <p class="word">
        {text.slice(0, vowel[0])}<mark>{text.slice(...vowel)}</mark>{text.slice(vowel[1])}
      </p>
      {item.spoken && <button disabled={!open} onClick={() => void say(text)}>Nog eens horen</button>}
      {result === null ? (
        <div class="row">
          <button class="choice" disabled={!open} onClick={() => void answer('lang')}>lang</button>
          <button class="choice" disabled={!open} onClick={() => void answer('kort')}>kort</button>
        </div>
      ) : result === 'fout-bewaren' ? (
        <>
          <p class="big">Bewaren lukt niet. Vraag hulp aan papa.</p>
        </>
      ) : (
        <>
          {result === 'juist' && <Gek />}
          <p class="big">{result === 'juist' ? 'Juist!' : 'Bijna! Luister nog eens'}</p>
          <button class="primary" onClick={() => {
            // a quick second tap must not skip the feedback
            if (Date.now() - answeredAt.current < 400) return;
            stopSaying();
            setResult(null);
            setIndex(index + 1);
          }}>Verder</button>
        </>
      )}
      <button class="stop" onClick={onDone}>Stoppen</button>
    </div>
  );
}
