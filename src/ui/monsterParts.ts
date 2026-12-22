export const SHIRT = { klankLengte: '#e8590c' } as const;
export const SKIN = ['#8ce99a', '#74c0fc', '#ffd43b', '#b197fc', '#ff8787', '#63e6be', '#faa2c1', '#c0eb75'];
export const BODIES = [
  'M50 14c22 0 30 16 30 32S70 72 50 72 20 62 20 46 28 14 50 14z',
  'M26 18h48q8 0 8 10v30q0 14-14 14H32q-14 0-14-14V28q0-10 8-10z',
  'M50 10l32 52q4 10-10 10H28q-14 0-10-10z',
  'M50 16c30 0 36 56 18 56H32C14 72 20 16 50 16z',
];
export const HORNS = [
  '',
  'M30 22l-6-16 18 10zM70 22l6-16-18 10z',
  'M50 16l-6-14h12z',
  'M32 20q-14-4-10-16 2 10 16 10zM68 20q14-4 10-16-2 10-16 10z',
];
export const MOUTHS = [
  'M36 56q14 12 28 0',
  'M36 58h28l-6 6-4-5-4 5-4-5-4 5z',
  'M40 58q10 8 20 0z',
  'M38 60q12-6 24 0',
];

export function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
