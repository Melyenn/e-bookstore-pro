import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchBook, fetchBooks, fetchGenres, type BooksQuery } from '../../api/books';

export const useGenres = () =>
  useQuery({ queryKey: ['genres'], queryFn: fetchGenres, staleTime: 10 * 60_000 });

/** Keeps the previous page on screen while the next one loads (no layout jump). */
export const useBooks = (query: BooksQuery) =>
  useQuery({
    queryKey: ['books', query],
    queryFn: () => fetchBooks(query),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

/** One book with its description, other books by the author and related books. */
export const bookQueryKey = (id: number | null, userId?: string) => ['book', id, userId ?? 'guest'] as const;

/** Keyed by reader too, because the response includes the reader's own rating. */
export const useBook = (id: number | null, userId?: string) =>
  useQuery({
    queryKey: bookQueryKey(id, userId),
    queryFn: () => fetchBook(id!),
    enabled: id !== null,
    staleTime: 60_000,
  });
