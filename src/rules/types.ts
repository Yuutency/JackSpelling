export type Length = 'lang' | 'kort';

export interface Word {
  id: string;
  text: string;
  answer: Length;
  /** target vowel as [start, end) in text */
  vowel: [number, number];
  rule: 'klankLengte';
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
}
