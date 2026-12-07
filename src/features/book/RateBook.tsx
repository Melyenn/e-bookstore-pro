import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { rateBook } from '../../api/books';
import type { BookDetail, BookDetailResponse } from '../../api/types';
import { focusRing } from '../../components/ui';
import { withReturnTo } from '../../lib/returnTo';
import { useAuth } from '../auth/AuthContext';
import { bookQueryKey } from '../catalog/queries';

const LABELS = ['', 'Did not like it', 'It was OK', 'Liked it', 'Really liked it', 'Loved it'];

/**
 * "Rate this book": logged-in readers pick 1–5 stars (again = change it). The average and count
 * shown everywhere come only from these ratings; guests are invited to log in.
 */
export function RateBook({ book, myRating }: { book: BookDetail; myRating: number | null }) {
  const { status, user } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [hover, setHover] = useState(0);

  const mutation = useMutation({
    mutationFn: (stars: number) => rateBook(book.id, stars),
    onSuccess: (res) => {
      queryClient.setQueryData<BookDetailResponse>(bookQueryKey(book.id, user?.id), (old) =>
        old ? { ...old, myRating: res.myRating, book: { ...old.book, rating: res.rating, ratingCount: res.ratingCount } } : old,
      );
      // Cards and lists show the average too.
      queryClient.invalidateQueries({ queryKey: ['books'] });
    },
  });

  const current = mutation.isPending ? (mutation.variables ?? myRating ?? 0) : (myRating ?? 0);
  const shown = hover || current;
  const fmt = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 1 });

  return (
    <section aria-labelledby="ratings-title" className="flex flex-col gap-gutter-sm">
      <h2 id="ratings-title" className="font-headline text-headline-md text-light-on-surface">
        Ratings
      </h2>
      <div className="flex flex-wrap items-center gap-x-gutter-xl gap-y-gutter-md">
        {book.ratingCount > 0 ? (
          <p className="flex items-baseline gap-2">
            <span className="font-display text-total-lg text-light-on-surface tabular-nums">{fmt(book.rating)}</span>
            <span aria-hidden="true" className="text-rating text-headline-md">
              ★
            </span>
            <span className="font-body text-body-md text-light-on-surface-variant tabular-nums">
              out of 5 · {book.ratingCount.toLocaleString('de-DE')} {book.ratingCount === 1 ? 'rating' : 'ratings'}
            </span>
          </p>
        ) : (
          <p className="font-body text-body-md text-light-on-surface-variant" data-testid="no-ratings">
            No ratings yet — be the first to rate this book.
          </p>
        )}

        {status === 'authenticated' ? (
          <div className="flex flex-col gap-1">
            <div role="radiogroup" aria-label="Your rating" className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
              <span className="font-label text-label-md text-light-on-surface-variant mr-2">Your rating</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={current === n}
                  aria-label={`${n} ${n === 1 ? 'star' : 'stars'} – ${LABELS[n]}`}
                  disabled={mutation.isPending}
                  onMouseEnter={() => setHover(n)}
                  onBlur={() => setHover(0)}
                  onClick={() => {
                    setHover(0); // show the confirmation right away
                    mutation.mutate(n);
                  }}
                  className={`inline-flex items-center justify-center w-9 h-9 rounded-full text-[1.625rem] leading-none transition-colors duration-state-change hover:bg-light-surface-container-low ${focusRing} ${
                    n <= shown ? 'text-rating' : 'text-light-outline-variant'
                  }`}
                >
                  ★
                </button>
              ))}
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant min-h-6" aria-live="polite">
              {mutation.isError
                ? `Couldn't save your rating. ${mutation.error.message}`
                : hover
                  ? LABELS[hover]
                  : myRating
                    ? `You rated this ${myRating} ${myRating === 1 ? 'star' : 'stars'} · click a star to change it`
                    : 'Tap a star to rate this book'}
            </p>
          </div>
        ) : status === 'guest' ? (
          <Link to={withReturnTo('/login', location.pathname)} className={`font-label text-label-md text-light-primary underline underline-offset-4 rounded-sm ${focusRing}`}>
            Log in to rate this book
          </Link>
        ) : null}
      </div>
    </section>
  );
}
