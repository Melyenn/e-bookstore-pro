import { memo } from 'react';
import type { Book } from '../../api/types';
import { Link } from 'react-router-dom';
import { BookCover } from '../../components/BookCover';
import { Icon } from '../../components/Icon';
import { focusRing } from '../../components/ui';
import { bookPath } from '../../lib/bookPath';
import { formatPrice } from '../../lib/formatPrice';
import { BuyActions } from '../cart/BuyActions';

/** Bestseller mark: the flame alone, pinned to the cover's top-right corner (the word is for screen readers and the tooltip). */
export function BestsellerMark({ className = '' }: { className?: string }) {
  return (
    <span
      title="Bestseller"
      className={`inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-tertiary-container text-light-on-tertiary-container shadow-md ring-2 ring-light-surface ${className}`}
    >
      <Icon name="local_fire_department" className="text-[1.25rem]" />
      <span className="sr-only">Bestseller</span>
    </span>
  );
}

/**
 * card-action from the catalog design: cover, title, author, year, rating, genre tag, price, Add to cart + Buy now.
 * Every text line is a single line ending in "…" when too long, so all cards in a row share one frame:
 * titles, authors, prices and buttons line up across the row.
 */
export const BookCard = memo(function BookCard({
  book,
  headingLevel = 'h2',
}: {
  book: Book;
  headingLevel?: 'h2' | 'h3';
}) {
  const Heading = headingLevel;
  return (
    <article className="min-w-0 flex flex-col gap-gutter-sm sm:gap-gutter-md h-full">
      {/* Cover and title both open the book page; the cover link is skipped by keyboard/screen readers (title link covers it). */}
      {/* The mark sits next to (not inside) the cover link, which is hidden from screen readers. */}
      <div className="relative transition-transform duration-state-change hover:-translate-y-0.5">
        <Link to={bookPath(book)} tabIndex={-1} aria-hidden="true" className="block">
          <BookCover book={book} decorative />
        </Link>
        {book.bestseller && <BestsellerMark className="absolute top-2 right-2 pointer-events-none" />}
      </div>
      <div className="flex flex-col gap-gutter-sm flex-1 justify-between min-w-0">
        <div className="flex flex-col gap-0.5 sm:gap-1 min-w-0">
          <Heading className="font-headline text-headline-sm text-light-on-surface truncate" title={book.title}>
            <Link to={bookPath(book)} className={`rounded-sm hover:text-light-primary hover:underline underline-offset-4 ${focusRing}`}>
              {book.title}
            </Link>
          </Heading>
          <p className="flex min-w-0 font-body text-body-md text-light-on-surface-variant" title={book.author}>
            <span className="truncate">{book.author}</span>
            <span className="shrink-0 tabular-nums">&nbsp;· {book.publishedYear}</span>
          </p>
          <p className="flex items-center min-w-0 font-label text-label-sm text-light-on-surface-variant tabular-nums">
            {book.ratingCount > 0 ? (
              <span className="truncate" aria-label={`Rated ${book.rating} out of 5 by ${book.ratingCount} readers`}>
                <span aria-hidden="true" className="text-rating">★</span> {book.rating.toLocaleString('de-DE', { minimumFractionDigits: 1 })}{' '}
                <span className="font-normal">({book.ratingCount.toLocaleString('de-DE')})</span>
              </span>
            ) : (
              <span className="truncate font-normal">No ratings yet</span>
            )}
          </p>
          <div className="flex items-center justify-between gap-2 pt-1">
            <span
              title={book.category}
              className="hidden sm:inline-block min-w-0 truncate px-2.5 py-0.5 rounded-sm bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm"
            >
              {book.category}
            </span>
            <span className="ml-auto shrink-0 font-label text-label-lg text-light-primary tabular-nums">{formatPrice(book.priceCents)}</span>
          </div>
        </div>
        <BuyActions book={book} />
      </div>
    </article>
  );
});
