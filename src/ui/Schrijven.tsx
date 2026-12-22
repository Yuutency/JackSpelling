import { useEffect, useRef, useState } from 'preact/hooks';
import { say, SCHRIJF, sayAll, stopSaying, type Said } from '../audio/say';
import { dayKey, type Progress, type Rank } from '../rules/progress';
import type { Item } from '../rules/round';
import type { Attempt } from '../rules/types';
import { addDrawing } from '../store/db';
import { Celebration } from './Celebration';
import { DrawPad } from './DrawPad';

interface Props {
  items: Item[];
  progress: Progress;
  record: (a: Attempt) => Promise<void>;
  onFinish: () => void;
  onStop: () => void;
  onRank?: (rank: Rank) => void;
}

export function Schrijven({ items, progress, record, onFinish, onStop, onRank }: Props) {
  const [index, setIndex] = useState(0);
  const [ink, setInk] = useState(false);
  const [checking, setChecking] = useState(false);
  const [pad, setPad] = useState(0);
  const [voice, setVoice] = useState<Said>('spoken');
  const [saveFailed, setSaveFailed] = useState(false);
  const [seenRank, setSeenRank] = useState(progress.rank);
  const canvas = useRef<HTMLCanvasElement>(null);
  const saving = useRef(false);
  const checkedAt = useRef(0);
  const item = items[index];
  const celebrate = progress.rank && progress.rank !== seenRank;

  useEffect(() => () => stopSaying(), []);
  useEffect(() => {
    if (!item) return;
    let live = true;
    saving.current = false;
    setVoice('spoken');
    const heard = index === 0 ? sayAll([SCHRIJF, item.word.text]) : say(item.word.text);
    void heard.then((r) => live && report(r));
    return () => {
      live = false;
    };
  }, [index]);

  useEffect(() => {
    if (!item && !celebrate) onFinish();
  }, [item, celebrate]);

  // a word cut off by a replay says nothing about the voice
  const report = (r: Said) => r !== 'interrupted' && setVoice(r);

  function next() {
    stopSaying();
    setInk(false);
    setChecking(false);
    setPad((p) => p + 1);
    setIndex((i) => i + 1);
  }

  async function judge(correct: boolean) {
    // the choice sits where "Kijk na" was: a double tap must not answer
    if (saving.current || Date.now() - checkedAt.current < 400) return;
    saving.current = true;
    try {
      const png = await new Promise<Blob | null>((resolve) => canvas.current!.toBlob(resolve, 'image/png'));
      if (!png) throw new Error('geen tekening');
      const at = Date.now();
      const id = `${at}-${item.word.id}`;
      const day = dayKey(new Date(at));
      await addDrawing({ id, wordId: item.word.id, day, at, png, reviewed: false });
      await record({ at, day, wordId: item.word.id, mission: 'schrijven', correct, judge: 'self', kind: item.kind, ref: id });
    } catch {
      setSaveFailed(true);
      return;
    }
    next();
  }

  if (celebrate) return <Celebration rank={progress.rank!} onNext={() => { onRank?.(progress.rank!); setSeenRank(progress.rank); }} />;
  if (!item) return null;

  return (
    <div class="screen">
      <h1>Schrijfmissie</h1>
      <p>Woord {index + 1} van {items.length}</p>
      {checking ? <p class="word">{item.word.text}</p> : <p class="big">Luister en schrijf het woord.</p>}
      <DrawPad key={pad} canvas={canvas} disabled={checking} onInk={() => setInk(true)} />
      {voice !== 'spoken' && !checking && (
        <div class="row">
          <p>Geen stem: vraag papa om de woorden in te spreken.</p>
          <button onClick={next}>Dit woord overslaan</button>
        </div>
      )}
      {saveFailed ? (
        <p class="big">Bewaren lukt niet. Vraag hulp aan papa.</p>
      ) : checking ? (
        <div class="row">
          <button class="choice" onClick={() => void judge(true)}>Juist</button>
          <button class="choice" onClick={() => void judge(false)}>Nog oefenen</button>
        </div>
      ) : (
        <div class="row">
          <button onClick={() => void say(item.word.text).then(report)}>Nog eens horen</button>
          <button onClick={() => { setInk(false); setPad((p) => p + 1); }}>Wis</button>
          <button class="primary" disabled={!ink} onClick={() => { checkedAt.current = Date.now(); setChecking(true); }}>Kijk na</button>
        </div>
      )}
      <button class="stop" onClick={onStop}>Stoppen</button>
    </div>
  );
}
