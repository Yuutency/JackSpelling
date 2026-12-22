import type { Rank } from '../rules/progress';

export function Celebration({ rank, onNext }: { rank: Rank; onNext: () => void }) {
  return (
    <div class="screen celebrate">
      <h1>Nieuwe rang: {rank}!</h1>
      <p class="big">Kies het gezinsspel of de film.</p>
      <button class="primary" onClick={onNext}>Verder</button>
    </div>
  );
}
