import { request } from './client';
import type { BooksPage, GenresResponse } from './types';

export interface BooksQuery {
  q?: string;
  genre?: string;
  page?: number;
  limit?: number;
  ids?: number[];
}

export function fetchBooks(query: BooksQuery): Promise<BooksPage> {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.genre) params.set('genre', query.genre);
  if (query.page) params.set('page', String(query.page));
  if (query.limit) params.set('limit', String(query.limit));
  if (query.ids?.length) params.set('ids', query.ids.join(','));
  return request<BooksPage>(`/books?${params}`);
}

export const fetchGenres = () => request<GenresResponse>('/genres');
