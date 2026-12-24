import { useEffect, useRef, useState } from 'preact/hooks';
import type { Drawing } from '../rules/types';
import { addAttempt, loadDrawings, markReviewed } from '../store/db';

export function PapaReview({ onChanged }: { onChanged: () => void }) {
  const [waiting, setWaiting] = useState<Drawing[] | null>(null);
  const [url, setUrl] = useState('');
  const [message, setMessage] = useState('');
  const busy = useRef(false);
  const shownAt = useRef(0);
  const current = waiting?.[0];

  async function load() {
    const open = (await loadDrawings()).filter((d) => !d.reviewed);
    // set before the drawing is on screen: effects run too late for a fast tap
    shownAt.current = Date.now();
    setWaiting(open);
  }
  useEffect(() => void load(), []);

  useEffect(() => {
    if (!current) return;
    const next = URL.createObjectURL(current.png);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [current?.id]);

  async function judge(d: Drawing, correct: boolean) {
    if (busy.current || Date.now() - shownAt.current < 400) return;
    busy.current = true;
    try {
      // the day of writing counts, not the day of checking
      await addAttempt({
        at: Date.now(), day: d.day, wordId: d.wordId, correct, judge: 'papa', ref: d.id,
        ...(d.series ? { mission: 'reeks', kind: 'extra', series: d.series, run: d.run } : { mission: 'schrijven', kind: 'monster' }),
      });
      await markReviewed(d.id);
      await load();
      onChanged();
    } catch {
      setMessage('Bewaren is niet gelukt.');
    }
    busy.current = false;
  }

  if (!waiting) return null;
  if (!current) return <p>Niets om na te kijken.</p>;
  return (
    <div class="panel">
      <p>Nog {waiting.length} om na te kijken</p>
      <p class="word">{current.wordId}</p>
      <img class="pad" src={url} alt={`Geschreven: ${current.wordId}`} />
      <div class="row">
        <button class="choice" onClick={() => void judge(current, true)}>Goed</button>
        <button class="choice" onClick={() => void judge(current, false)}>Niet goed</button>
      </div>
      {message && <p>{message}</p>}
    </div>
  );
}
