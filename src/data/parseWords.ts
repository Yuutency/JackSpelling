const ARTICLES = new Set(['de', 'het', 'een']);
const MAX_LENGTH = 30;

export function parseWords(text: string): string[] {
  const words = text
    // Word and WhatsApp use curly apostrophes, some PDFs split é into two characters
    .normalize('NFC')
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .toLowerCase()
    .replace(/[^\p{L}\s'-]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^['-]+|['-]+$/g, ''))
    .filter((w) => w.length > 1 && w.length <= MAX_LENGTH && !ARTICLES.has(w));
  return [...new Set(words)];
}
