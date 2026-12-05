/**
 * Typographic cover colors from the approved design: 7 two-tone pairs (`genre-*` / `genre-*-sub`).
 * Class names are written out in full so Tailwind can see them.
 */
export const TONES = {
  arch: { bg: 'bg-genre-arch', band: 'bg-genre-arch-sub' },
  history: { bg: 'bg-genre-history', band: 'bg-genre-history-sub' },
  poetry: { bg: 'bg-genre-poetry', band: 'bg-genre-poetry-sub' },
  science: { bg: 'bg-genre-science', band: 'bg-genre-science-sub' },
  phil: { bg: 'bg-genre-phil', band: 'bg-genre-phil-sub' },
  essays: { bg: 'bg-genre-essays', band: 'bg-genre-essays-sub' },
  fiction: { bg: 'bg-genre-fiction', band: 'bg-genre-fiction-sub' },
} as const;

export type Tone = keyof typeof TONES;
const ORDER: Tone[] = ['arch', 'history', 'poetry', 'science', 'phil', 'essays', 'fiction'];

/** Per-book tone, stable across renders, so a shelf of one genre still looks varied (as in the design). */
export function bookTone(bookId: number): Tone {
  return ORDER[bookId % ORDER.length];
}

/** Genre tile colors exactly as in the Home page design. */
export const GENRE_TONE: Record<string, Tone> = {
  'Literary Fiction': 'fiction',
  Classics: 'arch',
  'Science Fiction': 'science',
  Fantasy: 'fiction',
  'Mystery & Crime': 'phil',
  'Thriller & Suspense': 'essays',
  Romance: 'poetry',
  'Historical Fiction': 'history',
  Horror: 'phil',
  'Young Adult': 'science',
  'Biography & Memoir': 'arch',
  History: 'history',
  Philosophy: 'phil',
  'Science & Nature': 'science',
  'Psychology & Self-Help': 'fiction',
  'Business & Economics': 'arch',
  Travel: 'science',
  'Cooking & Food': 'history',
  Poetry: 'poetry',
  'German Literature': 'essays',
};

/** Short form for tiny covers: "The Neverending Story" → "Neverending Story". */
export function shortTitle(title: string): string {
  return title.replace(/^(The|A|An)\s+/i, '');
}

/** "Johann Wolfgang von Goethe" → "Goethe" (used on tiny covers). */
export function surname(author: string): string {
  const first = author.split('&')[0].trim();
  const parts = first.split(/\s+/);
  const particle = parts.length > 2 && /^(le|la|de|du|von|van|der)$/i.test(parts[parts.length - 2]);
  return parts.slice(particle ? -2 : -1).join(' ');
}
