import { SERIES, TITLES, type SeriesName } from '../data/pairs';
import { FLITS_SIZE, MIXED_AT, mixedOpen, RUN_SIZE, runSize, seriesStats } from '../rules/series';
import type { Attempt } from '../rules/types';

interface Props {
  log: Attempt[];
  onStart: (series: SeriesName) => void;
  onBack: () => void;
}

export function Reeksen({ log, onStart, onBack }: Props) {
  const stats = seriesStats(log);
  const open = mixedOpen(log);
  return (
    <div class="screen">
      <h1>Spelreeksen</h1>
      <p>{`${RUN_SIZE} woorden per reeks, ${FLITS_SIZE} in de Flitsmissie. De punten komen op het einde.`}</p>
      {SERIES.map((s) => (
        <button key={s} class="choice wide" disabled={s === 'gemengd' && !open} onClick={() => onStart(s)}>
          {TITLES[s]}
          {stats[s].finished > 0 && <small>{`${stats[s].finished} keer uitgespeeld, beste: ${stats[s].best} van ${runSize(s)}`}</small>}
        </button>
      ))}
      {!open && <p>{`Gemengd gaat open bij ${MIXED_AT} van de ${RUN_SIZE} in de twee andere reeksen.`}</p>}
      <button class="primary" onClick={onBack}>Terug</button>
    </div>
  );
}
