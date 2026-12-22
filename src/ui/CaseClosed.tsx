import { STEP_NAMES, type Monster } from '../rules/progress';

interface Props {
  /** monsters that are new or moved up in this round */
  changed: Monster[];
  onExtra: () => void;
  onDone: () => void;
}

export function CaseClosed({ changed, onExtra, onDone }: Props) {
  return (
    <div class="screen">
      <h1>Zaak gesloten</h1>
      {changed.length > 0 && (
        <ul class="big">
          {changed.map((m) => <li key={m.wordId}>{`${m.wordId}: ${STEP_NAMES[m.step]}`}</li>)}
        </ul>
      )}
      <p class="big">Goed gewerkt, agent!</p>
      <div class="row">
        <button onClick={onExtra}>Nog een ronde (zonder punten)</button>
        <button class="primary" onClick={onDone}>Klaar</button>
      </div>
    </div>
  );
}
