import { useEffect, useRef, useState } from 'preact/hooks';
import { explain, pairOf, RULES, TITLES, type SeriesName } from '../data/pairs';
import { BIJNA, say, sayAll, stopSaying } from '../audio/say';
import { LOCK_MS } from '../audio/speak';
import { dayKey } from '../rules/progress';
import { runSteps, seriesPoints, type Run } from '../rules/series';
import type { Attempt } from '../rules/types';
import { addDrawing } from '../store/db';
import { DrawPad } from './DrawPad';
import { Gek } from './Gek';

interface Props {
  series: SeriesName;
  run: Run;
  log: Attempt[];
  record: (a: Attempt) => Promise<void>;
  onDone: () => void;
}

/** taps this soon after a button appeared belong to the button that was there before */
const GUARD_MS = 400;

export function Reeks({ series, run, log, record, onDone }: Props) {
  const { steps, done, right } = runSteps(run, log);
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(done);
  const [open, setOpen] = useState(false);
  const [vowel, setVowel] = useState('');
  const [end, setEnd] = useState('');
  const [result, setResult] = useState<'juist' | 'bijna' | null>(null);
  const [ink, setInk] = useState(false);
  const [checking, setChecking] = useState(false);
  const [pad, setPad] = useState(0);
  const [failed, setFailed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const saving = useRef(false);
  const shownAt = useRef(0);
  const openedAt = useRef(Date.now());
  const step = started ? steps[index] : undefined;
  const pair = step && pairOf(step.wordId)!;

  useEffect(() => {
    void say(RULES[series]);
    return () => stopSaying();
  }, []);

  useEffect(() => {
    if (!step) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unlock = () => live && setOpen(true);
    saving.current = false;
    setOpen(false);
    void say(step.wordId).then((r) => (r === 'spoken' ? unlock() : live && (timer = setTimeout(unlock, LOCK_MS))));
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [index, started]);

  function next() {
    stopSaying();
    saving.current = false;
    setVowel('');
    setEnd('');
    setResult(null);
    setInk(false);
    setChecking(false);
    setPad((p) => p + 1);
    setIndex(index + 1);
  }

  const attempt = (wordId: string, correct: boolean, repeat: boolean, judge: 'app' | 'self', ref?: string): Attempt => {
    const at = Date.now();
    return { at, day: dayKey(new Date(at)), wordId, mission: 'reeks', correct, judge, kind: repeat ? 'extra' : 'oefen', series, run: run.id, ...(ref ? { ref } : {}) };
  };

  async function choose() {
    if (saving.current) return;
    saving.current = true;
    // only the letter the series is about can be wrong
    const long = pair!.rule === 'verenkelen';
    const correct =
      (series === 'verdubbelen' || vowel === pair!.vowel) &&
      (series === 'verenkelen' || end === (long ? pair!.end : pair!.end + pair!.end));
    try {
      await record(attempt(step!.wordId, correct, step!.repeat, 'app'));
    } catch {
      setFailed(true);
      return;
    }
    shownAt.current = Date.now();
    setResult(correct ? 'juist' : 'bijna');
    if (!correct) void sayAll([BIJNA, step!.wordId]);
  }

  async function judge(correct: boolean) {
    if (saving.current || Date.now() - shownAt.current < GUARD_MS) return;
    saving.current = true;
    try {
      const png = await new Promise<Blob | null>((resolve) => canvas.current!.toBlob(resolve, 'image/png'));
      if (!png) throw new Error('geen tekening');
      const at = Date.now();
      const id = `${at}-${step!.wordId}-${series}`;
      await addDrawing({ id, wordId: step!.wordId, day: dayKey(new Date(at)), at, png, reviewed: false, series, run: run.id });
      await record(attempt(step!.wordId, correct, false, 'self', id));
    } catch {
      setFailed(true);
      return;
    }
    next();
  }

  const stop = <button class="stop" onClick={onDone}>Stoppen</button>;

  if (!started) {
    return (
      <div class="screen">
        <h1>{TITLES[series]}</h1>
        <p class="big">{RULES[series]}</p>
        <button onClick={() => void say(RULES[series])}>Nog eens horen</button>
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

  if (!step || !pair) {
    const added = seriesPoints(log) - seriesPoints(log.filter((t) => t.run !== run.id));
    const score = `${right} van ${run.words.length} juist`;
    return (
      <div class="screen">
        <h1>Reeks klaar!</h1>
        <p class="big">{added === 0 && right > 0 ? `${score}. Je beste score van vandaag telt al.` : `${score}: ${added} ${added === 1 ? 'punt' : 'punten'} erbij.`}</p>
        <button class="primary" onClick={onDone}>Klaar</button>
      </div>
    );
  }

  const long = pair.rule === 'verenkelen';
  const vowels = [pair.vowel, pair.vowel + pair.vowel];
  const ends = [pair.end, pair.end + pair.end];

  const letters = (options: string[], chosen: string, set: (v: string) => void) => (
    <span class="letters">
      {options.map((o) => (
        <button key={o} class={chosen === o ? 'primary' : ''} aria-pressed={chosen === o} disabled={!open || result !== null} onClick={() => set(o)}>{o}</button>
      ))}
    </span>
  );

  return (
    <div class="screen">
      <p>Woord {index + 1} van {steps.length}</p>
      {!checking && <p class="word small">1 {pair.singular}</p>}
      {step.mode === 'kies' ? (
        <>
          {result === null && <p class="big">En twee?</p>}
          <div class="build">
            <span>{pair.head}</span>
            {series === 'verdubbelen' ? <span>{pair.vowel}</span> : letters(vowels, vowel, setVowel)}
            {series === 'verenkelen' ? <span>{pair.end}</span> : letters(ends, end, setEnd)}
            <span>en</span>
          </div>
          {failed ? (
            <p class="big">Bewaren lukt niet. Vraag hulp aan papa.</p>
          ) : result === null ? (
            <div class="row">
              <button disabled={!open} onClick={() => void say(step.wordId)}>Nog eens horen</button>
              <button
                class="primary"
                disabled={!open || (series !== 'verdubbelen' && !vowel) || (series !== 'verenkelen' && !end)}
                onClick={() => void choose()}
              >Klaar</button>
            </div>
          ) : (
            <>
              {result === 'juist' && <Gek />}
              <p class="big">{result === 'juist' ? 'Juist!' : 'Bijna! Luister nog eens'}</p>
              <p class="word small">{step.wordId}</p>
              {result === 'bijna' && <p class="big">{explain(pair)}</p>}
              <button class="primary" onClick={() => { if (Date.now() - shownAt.current >= GUARD_MS) next(); }}>Verder</button>
            </>
          )}
        </>
      ) : (
        <>
          {checking ? <p class="word small">{step.wordId}</p> : <p class="big">Schrijf het woord voor meer dan één.</p>}
          <DrawPad key={pad} canvas={canvas} disabled={checking} onInk={() => setInk(true)} />
          {failed ? (
            <p class="big">Bewaren lukt niet. Vraag hulp aan papa.</p>
          ) : checking ? (
            <div class="row">
              <button class="choice" onClick={() => void judge(true)}>Juist</button>
              <button class="choice" onClick={() => void judge(false)}>Nog oefenen</button>
            </div>
          ) : (
            <div class="row">
              <button onClick={() => void say(step.wordId)}>Nog eens horen</button>
              <button onClick={() => { setInk(false); setPad((p) => p + 1); }}>Wis</button>
              <button class="primary" disabled={!ink} onClick={() => { shownAt.current = Date.now(); setChecking(true); }}>Kijk na</button>
            </div>
          )}
        </>
      )}
      {stop}
    </div>
  );
}
