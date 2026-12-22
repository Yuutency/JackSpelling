import { STEP_NAMES, TEAM_SIZE, type Progress } from '../rules/progress';
import { Monster } from './Monster';

export function Team({ progress, onBack }: { progress: Progress; onBack: () => void }) {
  const list = [...progress.monsters.values()].sort((a, b) => b.step - a.step);
  return (
    <div class="screen team">
      <h1>Mijn elftal</h1>
      <p>{progress.inTeam} van {TEAM_SIZE} basisspelers</p>
      {progress.teams > 0 && <p>Volle elftallen: {progress.teams}</p>}
      {list.length === 0 && <p>Je hebt nog geen monsters. Start een missie!</p>}
      <ul>
        {list.map((m) => (
          <li key={m.wordId}>
            <Monster wordId={m.wordId} step={m.step} />
            <span>{STEP_NAMES[m.step]}</span>
          </li>
        ))}
      </ul>
      <button class="primary" onClick={onBack}>Terug</button>
    </div>
  );
}
