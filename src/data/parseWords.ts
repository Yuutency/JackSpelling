const ARTICLES = new Set(['de', 'het', 'een']);
const MAX_LENGTH = 30;

export function parseWords(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\s'-]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^['-]+|['-]+$/g, ''))
    .filter((w) => w && w.length <= MAX_LENGTH && !ARTICLES.has(w));
  return [...new Set(words)];
}
