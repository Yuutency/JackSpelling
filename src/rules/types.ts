export type Length = 'lang' | 'kort';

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

export interface Attempt {
  at: number;
  /** local YYYY-MM-DD */
  day: string;
  wordId: string;
  mission: 'klankspringen' | 'schrijven' | 'leesrecord';
  correct: boolean;
  judge: 'app' | 'self' | 'papa';
  kind: Kind;
  /** drawing this attempt belongs to */
  ref?: string;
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
}
