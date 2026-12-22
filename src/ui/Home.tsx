import type { ComponentChildren } from 'preact';
import type { Progress } from '../rules/progress';

interface Props {
  name: string;
  progress: Progress;
  canPlay: boolean;
  onStart: () => void;
  onExtra: () => void;
  onTeam: () => void;
  onIntro: () => void;
  children?: ComponentChildren;
}

export function Home({ name, progress, canPlay, onStart, onExtra, onTeam, onIntro, children }: Props) {
  const { points, rank, nextRank, monsters } = progress;
  return (
    <div class="screen">
      <h1>Woordagent {name}</h1>
      <div class="row stats">
        <span>{points} punten</span>
        <span>{monsters.size} monsters</span>
        {rank && <span>{rank}</span>}
      </div>
      {nextRank && <p>Nog {nextRank.at - points} punten tot {nextRank.name}</p>}
      {canPlay ? (
        <button class="primary huge" onClick={onStart}>Start missie</button>
      ) : (
        <>
          <p class="big">Zaak gesloten voor vandaag!</p>
          <button class="primary" onClick={onExtra}>Nog een ronde (zonder punten)</button>
        </>
      )}
      <div class="row">
        <button onClick={onTeam}>Mijn elftal</button>
        <button onClick={onIntro}>Uitleg</button>
      </div>
      {children}
    </div>
  );
}
