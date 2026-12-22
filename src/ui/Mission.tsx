import { useState } from 'preact/hooks';
import type { Progress, Rank } from '../rules/progress';
import type { Item } from '../rules/round';
import type { Attempt } from '../rules/types';
import { CaseClosed } from './CaseClosed';
import { Klankspringen } from './Klankspringen';
import { Schrijven } from './Schrijven';

interface Props {
  items: Item[];
  /** asked after Klankspringen, so today's new monsters are already counted */
  planWriting: () => Item[];
  progress: Progress;
  record: (a: Attempt) => Promise<void>;
  onExtra: () => void;
  onDone: () => void;
  onRank?: (rank: Rank) => void;
}

export function Mission({ items, planWriting, progress, record, onExtra, onDone, onRank }: Props) {
  const [start] = useState(progress);
  const [writing, setWriting] = useState<Item[] | null>(() => (items.length ? null : planWriting()));
  const [written, setWritten] = useState(false);

  if (!writing) {
    return (
      <Klankspringen items={items} progress={progress} record={record} onExtra={onExtra} onDone={onDone} onRank={onRank}
        onFinish={() => setWriting(planWriting())} />
    );
  }
  if (writing.length && !written) {
    return <Schrijven items={writing} progress={progress} record={record} onFinish={() => setWritten(true)} onStop={onDone} onRank={onRank} />;
  }
  const changed = [...progress.monsters.values()].filter((m) => start.monsters.get(m.wordId)?.step !== m.step);
  return <CaseClosed changed={changed} onExtra={onExtra} onDone={onDone} />;
}
