import { seriesPoints, type Run } from '../rules/series';
import type { Attempt } from '../rules/types';

/** end screen of a series: what this run really added */
export function SeriesDone({ run, log, right, onDone }: { run: Run; log: Attempt[]; right: number; onDone: () => void }) {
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
