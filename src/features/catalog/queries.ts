import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchBooks, fetchGenres, type BooksQuery } from '../../api/books';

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
