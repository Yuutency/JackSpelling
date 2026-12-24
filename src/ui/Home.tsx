import type { ComponentChildren } from 'preact';
import type { Progress } from '../rules/progress';

interface Props {
  name: string;
  progress: Progress;
  canPlay: boolean;
  /** writings papa still has to check */
  waiting?: number;
  onStart: () => void;
  onExtra: () => void;
  onSeries?: () => void;
  onTeam: () => void;
  onIntro: () => void;
  children?: ComponentChildren;
}

export function Home({ name, progress, canPlay, waiting = 0, onStart, onExtra, onSeries, onTeam, onIntro, children }: Props) {
  const { points, rank, nextRank, monsters } = progress;
  return (
    <div class="screen">
      <h1>Woordagent {name}</h1>
      <div class="row stats">
        <span>{points} {points === 1 ? 'punt' : 'punten'}</span>
        <span>{monsters.size} {monsters.size === 1 ? 'monster' : 'monsters'}</span>
        {rank && <span>{rank}</span>}
      </div>
      {nextRank && <p>Nog {nextRank.at - points} {nextRank.at - points === 1 ? 'punt' : 'punten'} tot {nextRank.name}</p>}
      {canPlay ? (
        <button class="primary huge" onClick={onStart}>Start missie</button>
      ) : (
        <>
          <p class="big">Zaak gesloten voor vandaag!</p>
          <button class="primary" onClick={onExtra}>Nog een ronde (zonder punten)</button>
        </>
      )}
      <div class="row">
        {onSeries && <button onClick={onSeries}>Spelreeksen</button>}
        <button onClick={onTeam}>Mijn elftal</button>
        <button onClick={onIntro}>Uitleg</button>
      </div>
      {waiting > 0 && <p>{`Papa: ${waiting === 1 ? '1 woord' : `${waiting} woorden`} om na te kijken`}</p>}
      {children}
    </div>
  );
}
