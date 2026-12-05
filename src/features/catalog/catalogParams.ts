import type { BookSort, SearchField } from '../../api/books';

export const SEARCH_FIELDS: { value: SearchField; label: string; placeholder: string }[] = [
  { value: 'all', label: 'All', placeholder: 'Search by title or author' },
  { value: 'title', label: 'Title', placeholder: 'Search by title' },
  { value: 'author', label: 'Author', placeholder: 'Search by author' },
];

/** Sort choices shown to readers, in the order shoppers reach for them; the first is the default. */
export const SORT_OPTIONS: { value: BookSort; label: string }[] = [
  { value: 'popular', label: 'Popular' },
  { value: 'rating', label: 'Top rated' },
  { value: 'year_desc', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
];
export const DEFAULT_SORT: BookSort = 'popular';

/** Books per page the reader can pick (`?limit=`). */
export const PAGE_SIZES = [5, 10, 15, 20] as const;
export const DEFAULT_PAGE_SIZE = 10;
export const parsePageSize = (v: string | null): number =>
  (PAGE_SIZES as readonly number[]).includes(Number(v)) ? Number(v) : DEFAULT_PAGE_SIZE;

export const parseSearchField =(v: string | null): SearchField => (v === 'title' || v === 'author' ? v : 'all');

export const parseSort = (v: string | null): BookSort =>
  SORT_OPTIONS.some((o) => o.value === v) ? (v as BookSort) : DEFAULT_SORT;

/** `?genre=Fantasy,Horror` → ['Fantasy', 'Horror'] (deduplicated, order kept). */
export const parseGenres = (v: string | null): string[] =>
  v ? [...new Set(v.split(',').map((g) => g.trim()).filter(Boolean))] : [];

/** A non-negative number from the URL, or undefined. */
export function parseNumber(v: string | null, { int = false } = {}): number | undefined {
  if (v === null || v.trim() === '') return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return int ? Math.trunc(n) : n;
}

/** Adds the genre if missing, removes it if present. */
export const toggleGenre = (genres: string[], g: string) => (genres.includes(g) ? genres.filter((x) => x !== g) : [...genres, g]);


export interface Range {
  from?: number;
  to?: number;
}

export interface RangePreset extends Range {
  label: string;
}

/** Quick picks shown as radio options; each is an inclusive range. */
export const YEAR_PRESETS: RangePreset[] = [
  { label: '2025', from: 2025, to: 2025 },
  { label: '2024', from: 2024, to: 2024 },
  { label: '2023 and earlier', to: 2023 },
];

export const PRICE_PRESETS: RangePreset[] = [
  { label: 'Under 12 €', to: 11.99 },
  { label: '12 € – 14 €', from: 12, to: 14 },
  { label: 'Over 14 €', from: 14.01 },
];

export const sameRange = (a: Range, b: Range) => a.from === b.from && a.to === b.to;

/** "4★ & up" style options for the rating filter. */
export const RATING_OPTIONS = [4.5, 4, 3.5] as const;
