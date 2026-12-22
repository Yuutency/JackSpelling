import { useEffect, useRef, useState } from 'preact/hooks';
import type { Drawing } from '../rules/types';
import { addAttempt, loadDrawings, markReviewed } from '../store/db';

export function PapaReview({ onChanged }: { onChanged: () => void }) {
  const [waiting, setWaiting] = useState<Drawing[] | null>(null);
  const [url, setUrl] = useState('');
  const [message, setMessage] = useState('');
  const busy = useRef(false);
  const current = waiting?.[0];

  const load = async () => setWaiting((await loadDrawings()).filter((d) => !d.reviewed));
  useEffect(() => void load(), []);

  useEffect(() => {
    if (!current) return;
    const next = URL.createObjectURL(current.png);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [current?.id]);

  async function judge(d: Drawing, correct: boolean) {
    if (busy.current) return;
    busy.current = true;
    try {
      // the day of writing counts, not the day of checking
      await addAttempt({ at: Date.now(), day: d.day, wordId: d.wordId, mission: 'schrijven', correct, judge: 'papa', kind: 'monster', ref: d.id });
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
