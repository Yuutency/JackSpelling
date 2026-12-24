export type Length = 'lang' | 'kort';

import type { SeriesName } from '../data/pairs';

export interface Word {
  id: string;
  text: string;
  /** words without lang/kort are only used in the writing mission */
  answer?: Length;
  /** target vowel as [start, end) in text */
  vowel?: [number, number];
  rule: 'klankLengte' | 'schrijven';
  /** pasted by papa */
  custom?: boolean;
}

export type Kind = 'monster' | 'oefen' | 'extra';

export type { SeriesName as Series } from '../data/pairs';

export interface Attempt {
  at: number;
  /** local YYYY-MM-DD */
  day: string;
  wordId: string;
  mission: 'klankspringen' | 'schrijven' | 'leesrecord' | 'reeks';
  correct: boolean;
  judge: 'app' | 'self' | 'papa';
  kind: Kind;
  /** drawing this attempt belongs to */
  ref?: string;
  /** for mission 'reeks': which series and which run of it */
  series?: SeriesName;
  run?: number;
}

export interface CustomWord {
  id: string;
  text: string;
  answer?: Length;
  vowel?: [number, number];
  addedAt: number;
}

export interface Drawing {
  id: string;
  wordId: string;
  day: string;
  at: number;
  png: Blob;
  reviewed: boolean;
  /** written during a series: papa's judgement touches no monster */
  series?: SeriesName;
  run?: number;
}
