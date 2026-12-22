import type { Length, Word } from '../rules/types';

// [..] marks the target vowel.
const LANG = `m[aa]n r[aa]m l[aa]t b[oo]m b[ee]n b[o]men l[a]ten r[a]men m[a]nen l[aa]tste str[a]ten t[e]kenen
k[aa]s r[oo]s v[uu]r b[oo]t m[uu]r z[ee]p t[aa]k n[ee]f sch[aa]p st[ee]n d[uu]r p[ee]r d[oo]s
b[o]ten m[u]ren t[a]ken sch[a]pen k[a]mer v[o]gel t[a]fel z[e]pen r[o]zen w[a]ter`;

const KORT = `m[a]n r[a]m l[a]t b[o]m b[e]n b[o]mmen l[a]tten r[a]mmen m[a]nnen pl[a]nten sp[u]llen p[o]tloden
k[a]s r[o]s b[o]t z[e]s t[a]k n[e]k sch[i]p st[e]m m[u]s v[i]s k[i]p p[e]n b[a]l h[u]t
b[o]tten m[u]ssen t[a]kken k[i]ppen k[a]ssen p[e]nnen b[a]kken w[i]nnen s[o]kken`;

function parse(list: string, answer: Length): Word[] {
  return list.split(/\s+/).map((marked) => {
    const start = marked.indexOf('[');
    const end = marked.indexOf(']') - 1;
    const text = marked.replace(/[[\]]/g, '');
    return { id: text, text, answer, vowel: [start, end], rule: 'klankLengte' };
  });
}

export const WORDS: Word[] = [...parse(LANG, 'lang'), ...parse(KORT, 'kort')];
