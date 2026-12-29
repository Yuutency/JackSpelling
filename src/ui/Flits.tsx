import { useEffect, useRef, useState } from 'preact/hooks';
import { RULES, TITLES } from '../data/pairs';
import { say, stopSaying } from '../audio/say';
import { dayKey } from '../rules/progress';
import { runSteps, type Run } from '../rules/series';
import type { Attempt } from '../rules/types';
import { addDrawing } from '../store/db';
import { DrawPad } from './DrawPad';
import { Gek } from './Gek';
import { SeriesDone } from './SeriesDone';

interface Props {
  run: Run;
  log: Attempt[];
  record: (a: Attempt) => Promise<void>;
  onDone: () => void;
}

/** how long the word stays on screen */
export const FLITS_MS = 4000;
/** taps this soon after a button appeared belong to the button that was there before */
const GUARD_MS = 400;

type Phase = 'kijk' | 'schrijf' | 'na' | 'juist';

export function Flits({ run, log, record, onDone }: Props) {
  const { steps, done, right } = runSteps(run, log);
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(done);
  const [phase, setPhase] = useState<Phase>('kijk');
  const [ink, setInk] = useState(false);
  const [pad, setPad] = useState(0);
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const saving = useRef(false);
  const shownAt = useRef(0);
  const openedAt = useRef(Date.now());
  const step = started ? steps[index] : undefined;

  useEffect(() => {
    void say(RULES.flits);
    return () => stopSaying();
  }, []);

  useEffect(() => {
    if (!step) return;
    saving.current = false;
    void say(step.wordId);
    const timer = setTimeout(() => setPhase('schrijf'), FLITS_MS);
    return () => clearTimeout(timer);
  }, [index, started]);

  function next() {
    stopSaying();
    setPhase('kijk');
    setInk(false);
    setPad((p) => p + 1);
    setIndex(index + 1);
  }

  async function judge(correct: boolean) {
    if (saving.current || Date.now() - shownAt.current < GUARD_MS) return;
    saving.current = true;
    try {
      const png = await new Promise<Blob | null>((resolve) => canvas.current!.toBlob(resolve, 'image/png'));
      if (!png) throw new Error('geen tekening');
      const at = Date.now();
      const day = dayKey(new Date(at));
      const id = `${at}-${step!.wordId}-flits`;
      await addDrawing({ id, wordId: step!.wordId, day, at, png, reviewed: false, series: 'flits', run: run.id });
      await record({ at, day, wordId: step!.wordId, mission: 'reeks', correct, judge: 'self', kind: step!.repeat ? 'extra' : 'oefen', series: 'flits', run: run.id, ref: id });
    } catch {
      setFailed(true);
      return;
    }
    if (!correct) return next();
    shownAt.current = Date.now();
    setPhase('juist');
  }

  const stop = <button class="stop" onClick={onDone}>Stoppen</button>;

  if (!started) {
    return (
      <div class="screen">
        <h1>{TITLES.flits}</h1>
        <p class="big">{RULES.flits}</p>
        <button onClick={() => void say(RULES.flits)}>Nog eens horen</button>
        <button class="primary huge" onClick={() => {
          // a double tap on the menu must not skip the rule
          if (Date.now() - openedAt.current < GUARD_MS) return;
          stopSaying();
          setStarted(true);
        }}>{done ? 'Verder waar je was' : 'Start'}</button>
        {stop}
      </div>
    );
  }

  if (!step) return <SeriesDone run={run} log={log} right={right} onDone={onDone} />;

  return (
    <div class="screen">
      <p>Woord {index + 1} van {steps.length}</p>
      {phase === 'kijk' ? (
        <>
          <p class="big">Kijk goed.</p>
          <p class="word">{step.wordId}</p>
        </>
      ) : phase === 'juist' ? (
        <>
          <Gek />
          <p class="big">Juist!</p>
          <p class="word small">{step.wordId}</p>
          <button class="primary" onClick={() => { if (Date.now() - shownAt.current >= GUARD_MS) next(); }}>Verder</button>
        </>
      ) : (
        <>
          {phase === 'na' ? <p class="word small">{step.wordId}</p> : <p class="big">Schrijf het woord.</p>}
          <DrawPad key={pad} canvas={canvas} disabled={phase === 'na'} onInk={() => setInk(true)} />
          {failed ? (
            <p class="big">Bewaren lukt niet. Vraag hulp aan papa.</p>
          ) : phase === 'na' ? (
            <div class="row">
              <button class="choice" onClick={() => void judge(true)}>Juist</button>
              <button class="choice" onClick={() => void judge(false)}>Nog oefenen</button>
            </div>
          ) : (
            <div class="row">
              <button onClick={() => void say(step.wordId)}>Nog eens horen</button>
              <button onClick={() => { setInk(false); setPad((p) => p + 1); }}>Wis</button>
              <button class="primary" disabled={!ink} onClick={() => { shownAt.current = Date.now(); setPhase('na'); }}>Kijk na</button>
            </div>
          )}
        </>
      )}
      {stop}
    </div>
  );
}
