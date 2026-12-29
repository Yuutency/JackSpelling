import { useEffect, useState } from 'preact/hooks';
import { WORDS } from '../data/words';
import { dayKey, replay, waitingForPapa, type Rank } from '../rules/progress';
import { allWords, extraRound, planRound, planWriting, type Item } from '../rules/round';
import type { Attempt, CustomWord, Series } from '../rules/types';
import { addAttempt, DB_BLOCKED, loadLog, loadMeta, loadWords, saveMeta, type Meta } from '../store/db';
import { Celebration } from './Celebration';
import { FirstStart } from './FirstStart';
import { HoldButton } from './HoldButton';
import { Home } from './Home';
import { Mission } from './Mission';
import { Papa } from './Papa';
import { Flits } from './Flits';
import { Reeks } from './Reeks';
import { Reeksen } from './Reeksen';
import { newRun, runSteps, type Run } from '../rules/series';
import { Team } from './Team';
import { needsBackup } from '../store/backup';

type View = { name: 'home' } | { name: 'team' } | { name: 'papa' } | { name: 'intro' } | { name: 'series' } | { name: 'run'; series: Series; run: Run } | { name: 'play'; items: Item[]; extra: boolean; round: number };

export function App() {
  const [data, setData] = useState<{ meta: Meta; log: Attempt[]; own: CustomWord[] } | null>(null);
  const [view, setView] = useState<View>({ name: 'home' });
  const [failed, setFailed] = useState(false);
  const [busyElsewhere, setBusyElsewhere] = useState(false);
  // the tablet can resume this page days later: recompute what "today" offers
  const [, setSeen] = useState(0);

  async function reload() {
    setData({ meta: await loadMeta(), log: await loadLog(), own: await loadWords() });
  }

  useEffect(() => {
    void navigator.storage?.persist?.();
    reload().catch(() => setFailed(true));
    const onShow = () => document.visibilityState === 'visible' && setSeen(Date.now());
    document.addEventListener('visibilitychange', onShow);
    const onBlocked = () => setBusyElsewhere(true);
    window.addEventListener(DB_BLOCKED, onBlocked);
    return () => {
      document.removeEventListener('visibilitychange', onShow);
      window.removeEventListener(DB_BLOCKED, onBlocked);
    };
  }, []);

  if (busyElsewhere) return <p class="screen big">Sluit de app en open ze opnieuw.</p>;
  if (failed) return <p class="screen big">De opslag lukt niet. Sluit de app en probeer opnieuw.</p>;
  if (!data) return null;
  const { meta, log, own } = data;
  const words = allWords(WORDS, own);

  async function record(a: Attempt) {
    await addAttempt(a);
    setData((d) => d && { ...d, log: [...d.log, a] });
  }

  async function finishIntro(name: string) {
    const next = { ...meta, name, introSeen: true };
    await saveMeta(next);
    setData({ meta: next, log, own });
    setView({ name: 'home' });
  }

  async function celebrated(rank: Rank) {
    await saveMeta({ ...(await loadMeta()), celebrated: rank });
    setData((d) => d && { ...d, meta: { ...d.meta, celebrated: rank } });
  }

  async function startSeries(series: Series) {
    let run = meta.runs?.[series];
    const open = run && runSteps(run, log).done < runSteps(run, log).steps.length;
    if (!run || !open) {
      run = newRun(series, Date.now(), Math.random, own.map((w) => w.text));
      const stored = await loadMeta();
      const next = { ...stored, runs: { ...stored.runs, [series]: run } };
      await saveMeta(next);
      setData((d) => d && { ...d, meta: next });
    }
    setView({ name: 'run', series, run });
  }

  const home = () => setView({ name: 'home' });
  const play = (items: Item[], extra = false) => setView({ name: 'play', items, extra, round: Date.now() });
  const today = () => dayKey(new Date());

  if (!meta.introSeen) return <FirstStart onDone={finishIntro} />;
  if (view.name === 'intro') return <FirstStart name={meta.name} onDone={home} />;

  const progress = replay(log);
  if (view.name === 'series') {
    return <Reeksen log={log} onStart={(s) => void startSeries(s).catch(() => setFailed(true))} onBack={home} />;
  }
  if (view.name === 'run') {
    if (view.series === 'flits') return <Flits key={view.run.id} run={view.run} log={log} record={record} onDone={home} />;
    return <Reeks key={view.run.id} series={view.series} run={view.run} log={log} record={record} onDone={home} />;
  }
  if (view.name === 'team') return <Team progress={progress} onBack={home} />;
  if (view.name === 'papa') return <Papa meta={meta} log={log} onChanged={reload} onBack={home} />;
  if (view.name === 'play') {
    return (
      <Mission
        key={view.round}
        items={view.items}
        planWriting={() => (view.extra ? [] : planWriting(words, log, today()))}
        progress={progress}
        record={record}
        onExtra={() => play(extraRound(words, log, today()), true)}
        onDone={home}
        onRank={(rank) => void celebrated(rank)}
      />
    );
  }
  // papa's approval can reach a new rank while no mission is running
  if (progress.rank && progress.rank !== meta.celebrated) {
    const rank = progress.rank;
    return <Celebration rank={rank} onNext={() => void celebrated(rank)} />;
  }
  return (
    <Home
      name={meta.name}
      progress={progress}
      waiting={waitingForPapa(log)}
      canPlay={planRound(words, log, today()).length > 0 || planWriting(words, log, today()).length > 0}
      onStart={() => play(planRound(words, log, today()))}
      onExtra={() => play(extraRound(words, log, today()), true)}
      onSeries={() => setView({ name: 'series' })}
      onTeam={() => setView({ name: 'team' })}
      onIntro={() => setView({ name: 'intro' })}
    >
      {needsBackup(meta, log) && <p>Vraag papa om een back-up te maken.</p>}
      <HoldButton onHold={() => setView({ name: 'papa' })}>Papa (lang indrukken)</HoldButton>
    </Home>
  );
}
