import { useEffect, useRef, useState } from 'preact/hooks';
import { startRecording, type Recording } from '../audio/record';
import { say, stopSaying } from '../audio/say';
import { deleteRecording, saveRecording } from '../store/db';

interface Props {
  text: string;
  recorded: boolean;
  onChange: () => void;
}

const MAX_MS = 15_000;

export function Recorder({ text, recorded, onChange }: Props) {
  const [busy, setBusy] = useState<'idle' | 'starting' | 'recording'>('idle');
  const [message, setMessage] = useState('');
  const active = useRef<Recording | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const gone = useRef(false);

  useEffect(() => () => {
    gone.current = true;
    clearTimeout(timer.current);
    void active.current?.stop();
    active.current = undefined;
  }, []);

  async function start() {
    setBusy('starting');
    setMessage('');
    stopSaying();
    try {
      const recording = await startRecording();
      if (gone.current) return void recording.stop();
      active.current = recording;
      setBusy('recording');
      timer.current = setTimeout(() => void finish(), MAX_MS);
    } catch {
      setBusy('idle');
      setMessage('De microfoon werkt niet. Geef toestemming in Chrome.');
    }
  }

  async function finish() {
    const recording = active.current;
    if (!recording) return;
    active.current = undefined;
    clearTimeout(timer.current);
    try {
      await saveRecording(text, await recording.stop());
      onChange();
    } catch {
      setMessage('Opslaan is niet gelukt.');
    }
    setBusy('idle');
  }

  return (
    <span class="recorder">
      {busy === 'recording' ? (
        <button class="danger-inline" onClick={() => void finish()}>Stop</button>
      ) : (
        <button disabled={busy !== 'idle'} onClick={() => void start()}>Opnemen</button>
      )}
      {recorded && busy === 'idle' && (
        <>
          <button onClick={() => void say(text)}>Luisteren</button>
          <button onClick={() => void deleteRecording(text).then(onChange)}>Wissen</button>
        </>
      )}
      {message && <span>{message}</span>}
    </span>
  );
}
