import type { Step } from '../rules/progress';
import { BODIES, HORNS, MOUTHS, SHIRT, SKIN, hash } from './monsterParts';

export function Monster({ wordId, step }: { wordId: string; step: Step }) {
  const h = hash(wordId);
  const pick = <T,>(list: T[], shift: number) => list[(h >>> shift) % list.length];
  const skin = pick(SKIN, 0);
  const eyes = 1 + ((h >>> 9) % 3);
  const xs = eyes === 1 ? [50] : eyes === 2 ? [40, 60] : [34, 50, 66];
  return (
    <svg class={`monster step-${step}`} viewBox="0 0 100 100" role="img" aria-label={`Monster van ${wordId}`}>
      <path d={pick(HORNS, 3)} fill={skin} stroke="#222" />
      <path d={pick(BODIES, 6)} fill={skin} stroke="#222" stroke-width="2" />
      {xs.map((x, i) => (
        <g key={i}>
          <circle cx={x} cy="36" r={eyes === 1 ? 11 : 7} fill="#fff" stroke="#222" />
          <circle cx={x + ((h >>> 12) % 5) - 2} cy={36 + ((h >>> 15) % 5) - 2} r="3" fill="#222" />
        </g>
      ))}
      <path d={pick(MOUTHS, 18)} fill="#fff" stroke="#222" stroke-width="2.5" stroke-linecap="round" />
      <path d="M24 66h52l8 10-9 6v16H25V82l-9-6z" fill={SHIRT.klankLengte} stroke="#222" />
      <text x="50" y="90" text-anchor="middle" font-size={wordId.length > 6 ? 9 : 12} font-weight="700" fill="#fff">{wordId}</text>
    </svg>
  );
}
