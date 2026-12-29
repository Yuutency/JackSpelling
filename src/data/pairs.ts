export type Rule = 'verenkelen' | 'verdubbelen';

/** head + vowel + end: "m" "a" "n" gives maan/manen or man/mannen */
export interface Pair {
  rule: Rule;
  head: string;
  vowel: string;
  end: string;
  singular: string;
  plural: string;
}

// [vowel] marks the single vowel letter; the letter after it is the last consonant
const VERENKELEN = `m[a]n r[a]m b[o]m b[o]t m[u]r t[a]k sch[a]p st[e]n p[e]r z[e]p [u]r [o]g b[o]n kr[a]n sch[o]l str[a]t
b[e]n j[a]r b[e]r t[e]n w[e]k n[o]t [o]r v[u]r st[u]r h[a]k z[a]g pl[a]t p[a]l b[o]g tr[a]n b[a]n`;

const VERDUBBELEN = `m[a]n r[a]m b[o]m l[a]t b[o]t m[u]s t[a]k k[i]p k[a]s p[e]n b[a]k s[o]k b[a]l h[u]t st[e]m b[u]s
p[o]p b[e]d k[a]t p[e]t r[o]k k[o]p m[a]t m[u]g k[u]s b[e]l st[e]r z[o]n l[i]p sp[i]n kl[o]k br[u]g`;

function parse(list: string, rule: Rule): Pair[] {
  return list.split(/\s+/).map((marked) => {
    const [, head, vowel, end] = marked.match(/^(.*)\[(.)\](.)$/)!;
    const singular = head + (rule === 'verenkelen' ? vowel + vowel : vowel) + end;
    const plural = head + vowel + (rule === 'verenkelen' ? end : end + end) + 'en';
    return { rule, head, vowel, end, singular, plural };
  });
}

export const PAIRS: Pair[] = [...parse(VERENKELEN, 'verenkelen'), ...parse(VERDUBBELEN, 'verdubbelen')];

const byPlural = new Map(PAIRS.map((p) => [p.plural, p]));
export const pairOf = (plural: string) => byPlural.get(plural);

export function explain({ rule, head, vowel, end }: Pair): string {
  return rule === 'verenkelen'
    ? `${vowel}${vowel} klinkt lang: ${head}${vowel}-${end}en, met één ${vowel}.`
    : `${vowel} klinkt kort: ${head}${vowel}${end}-${end}en, met twee keer ${end}.`;
}

export type SeriesName = Rule | 'gemengd' | 'flits';

export const SERIES: SeriesName[] = ['verenkelen', 'verdubbelen', 'gemengd', 'flits'];

export const TITLES: Record<SeriesName, string> = {
  verenkelen: 'Verenkelen', verdubbelen: 'Verdubbelen', gemengd: 'Gemengd', flits: 'Flitsmissie',
};

/** read aloud before a series starts; papa can record them */
export const RULES: Record<SeriesName, string> = {
  verenkelen: 'Aan het einde van een klankgroep schrijf je een lange klank met één letter. Eén maan, twee manen.',
  verdubbelen: 'Blijft de klank kort? Dan schrijf je de letter erna twee keer. Eén man, twee mannen.',
  gemengd: 'Nu kies je zelf. Lange klank: één klinker. Korte klank: twee medeklinkers.',
  flits: 'Kijk goed. Het woord verdwijnt. Schrijf het dan zelf.',
};
