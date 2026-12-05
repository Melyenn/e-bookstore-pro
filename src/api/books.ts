import { request } from './client';
import type { BookDetailResponse, BooksPage, GenresResponse, RateBookResponse } from './types';

export type SearchField = 'all' | 'title' | 'author';
export type BookSort = 'title' | 'popular' | 'rating' | 'price_asc' | 'price_desc' | 'year_desc' | 'year_asc';

export interface BooksQuery {
  q?: string;
  /** Where `q` is matched; the API defaults to both title and author. */
  in?: SearchField;
  /** Any of these genres (OR). */
  genres?: string[];
  yearFrom?: number;
  yearTo?: number;
  /** Euros, inclusive. */
  priceMin?: number;
  priceMax?: number;
  /** e.g. 4 → only books rated 4★ and up. */
  minRating?: number;
  bestseller?: boolean;
  sort?: BookSort;
  page?: number;
  limit?: number;
  ids?: number[];
}

export function fetchBooks(query: BooksQuery): Promise<BooksPage> {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.q && query.in && query.in !== 'all') params.set('in', query.in);
  if (query.genres?.length) params.set('genre', query.genres.join(','));
  if (query.yearFrom !== undefined) params.set('yearFrom', String(query.yearFrom));
  if (query.yearTo !== undefined) params.set('yearTo', String(query.yearTo));
  if (query.priceMin !== undefined) params.set('priceMin', String(query.priceMin));
  if (query.priceMax !== undefined) params.set('priceMax', String(query.priceMax));
  if (query.minRating !== undefined) params.set('minRating', String(query.minRating));
  if (query.bestseller) params.set('bestseller', 'true');
  if (query.sort && query.sort !== 'title') params.set('sort', query.sort);
  if (query.page) params.set('page', String(query.page));
  if (query.limit) params.set('limit', String(query.limit));
  if (query.ids?.length) params.set('ids', query.ids.join(','));
  return request<BooksPage>(`/books?${params}`);
}

export const fetchBook = (id: number) => request<BookDetailResponse>(`/books/${id}`);

/** The logged-in reader rates a book 1–5 (rating again replaces it). */
export const rateBook = (id: number, stars: number) =>
  request<RateBookResponse>(`/books/${id}/rating`, { method: 'PUT', body: { stars } });

export const fetchGenres = () => request<GenresResponse>('/genres');
