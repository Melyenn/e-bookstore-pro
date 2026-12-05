import { useCallback, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookCardSkeleton } from '../../components/Skeleton';
import { focusRing } from '../../components/ui';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { useCart } from '../cart/CartContext';
import { useAddToCart } from '../cart/useAddToCart';
import { BookCard } from './BookCard';
import { CatalogEmpty, CatalogError } from './CatalogStates';
import { GenreChips } from './GenreChips';
import { Pagination } from './Pagination';
import { useBooks, useGenres } from './queries';

const PAGE_SIZE = 12;

/** /books — search, genre and page live in the URL (`?q=&genre=&page=`). */
export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q')?.trim() ?? '';
  const genre = params.get('genre') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const genres = useGenres();
  const books = useBooks({ q: q || undefined, genre: genre || undefined, page, limit: PAGE_SIZE });
  const cart = useCart();
  const addToCart = useAddToCart();
  const gridTop = useRef<HTMLDivElement>(null);

  useDocumentTitle(genre ? `${genre} books` : q ? `Search: ${q}` : 'Find your next read');

  const update = useCallback(
    (changes: Record<string, string | null>, { resetPage = true } = {}) => {
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(changes)) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        if (resetPage) next.delete('page');
        return next;
      });
    },
    [setParams],
  );

  const goToPage = (p: number) => {
    update({ page: p > 1 ? String(p) : null }, { resetPage: false });
    gridTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // A page past the end (e.g. an old link) → go to the last page that exists.
  const totalPages = books.data?.totalPages ?? 0;
  useEffect(() => {
    if (!books.isPlaceholderData && totalPages > 0 && page > totalPages) update({ page: String(totalPages) }, { resetPage: false });
  }, [page, totalPages, books.isPlaceholderData, update]);

  const catalogSize = genres.data ? Object.values(genres.data.counts).reduce((a, b) => a + b, 0) : null;
  const data = books.data;
  const showSkeleton = books.isPending;
  const showError = books.isError && !data;
  const isEmpty = data && data.total === 0;

  return (
    <div className="max-w-page w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg md:pt-section md:pb-section flex flex-col gap-gutter-md md:gap-gutter-lg">
      <div className="flex flex-col gap-gutter-xs md:border-b md:border-light-outline-variant md:pb-gutter-md">
        <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface">Find your next read</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          {catalogSize ? `${catalogSize} digital editions across 20 genres` : 'Browse digital editions by genre or search directly—no account required.'}
        </p>
      </div>

      <GenreChips genres={genres.data?.items ?? []} active={genre} onSelect={(g) => update({ genre: g || null })} />

      {!isEmpty && !showError && (
        <div ref={gridTop} className="flex flex-wrap items-center justify-between gap-gutter-sm md:gap-gutter-md border-b border-light-outline-variant pb-gutter-xs md:border-0 md:pb-0 scroll-mt-28">
          <p className="font-body text-body-md text-light-on-surface-variant tabular-nums" aria-live="polite">
            {data ? (
              <>
                <span className="font-bold text-light-on-surface">
                  {data.items.length} of {data.total} {data.total === 1 ? 'book' : 'books'}
                </span>
                {genre && ` · ${genre}`}
                {q && ` · “${q}”`}
              </>
            ) : (
              'Loading books…'
            )}
          </p>
          {(genre || q) && (
            <div className="flex flex-wrap items-center gap-gutter-sm">
              {genre && (
                <button
                  type="button"
                  onClick={() => update({ genre: null })}
                  aria-label={`Remove ${genre} filter`}
                  className={`hidden md:inline-flex items-center gap-2 min-h-11 px-4 py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container border border-light-outline-variant font-label text-label-md hover:border-light-primary ${focusRing}`}
                >
                  {genre} ×
                </button>
              )}
              {q && (
                <button
                  type="button"
                  onClick={() => update({ q: null })}
                  aria-label={`Remove search “${q}”`}
                  className={`hidden md:inline-flex items-center gap-2 min-h-11 px-4 py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container border border-light-outline-variant font-label text-label-md hover:border-light-primary ${focusRing}`}
                >
                  “{q}” ×
                </button>
              )}
              <button
                type="button"
                onClick={() => update({ genre: null, q: null })}
                className={`inline-flex items-center min-h-11 px-2 md:px-3 rounded-sm font-body text-body-md text-light-primary underline underline-offset-4 hover:text-light-primary-container ${focusRing}`}
              >
                <span className="md:hidden">Clear</span>
                <span className="hidden md:inline">Clear filters</span>
              </button>
            </div>
          )}
        </div>
      )}

      {showError ? (
        <div className="pt-gutter-lg">
          <CatalogError message={books.error?.message} onRetry={() => books.refetch()} retrying={books.isFetching} />
        </div>
      ) : isEmpty ? (
        <div className="pt-gutter-lg">
          <CatalogEmpty
            q={q}
            genre={genre}
            counts={genres.data?.counts}
            onClearSearch={() => update(q ? { q: null } : { genre: null })}
            onPickGenre={(g) => update({ genre: g, q: null })}
          />
        </div>
      ) : (
        <section
          aria-label="Book catalog"
          aria-busy={showSkeleton || books.isFetching}
          className={`grid grid-cols-2 lg:grid-cols-4 gap-x-gutter-md md:gap-x-gutter-lg gap-y-gutter-lg md:gap-y-gutter-xl items-stretch transition-opacity duration-state-change ${
            books.isPlaceholderData ? 'opacity-60' : ''
          }`}
        >
          {showSkeleton
            ? Array.from({ length: 8 }, (_, i) => <BookCardSkeleton key={i} index={i} />)
            : data!.items.map((b) => <BookCard key={b.id} book={b} inCart={cart.has(b.id)} onAdd={addToCart} />)}
        </section>
      )}

      {books.isError && data && (
        <p role="alert" className="font-body text-body-md text-light-error text-center">
          Couldn't refresh the list. {books.error.message}{' '}
          <button type="button" className="underline underline-offset-4 font-bold" onClick={() => books.refetch()}>
            Retry
          </button>
        </p>
      )}

      {data && !isEmpty && <Pagination page={data.page} totalPages={data.totalPages} onChange={goToPage} />}
    </div>
  );
}
