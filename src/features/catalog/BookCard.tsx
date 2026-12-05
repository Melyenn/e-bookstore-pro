import { memo } from 'react';
import type { Book } from '../../api/types';
import { Link } from 'react-router-dom';
import { BookCover } from '../../components/BookCover';
import { focusRing } from '../../components/ui';
import { bookPath } from '../../lib/bookPath';
import { formatPrice } from '../../lib/formatPrice';
import { BuyActions } from '../cart/BuyActions';

/** card-action from the catalog design: cover, title, author, year, rating, genre tag, price, Add to cart + Buy now. */
export const BookCard = memo(function BookCard({
  book,
  headingLevel = 'h2',
}: {
  book: Book;
  headingLevel?: 'h2' | 'h3';
}) {
  const Heading = headingLevel;
  return (
    <article className="flex flex-col gap-gutter-sm sm:gap-gutter-md h-full">
      {/* Cover and title both open the book page; the cover link is skipped by keyboard/screen readers (title link covers it). */}
      <Link to={bookPath(book)} tabIndex={-1} aria-hidden="true" className="block transition-transform duration-state-change hover:-translate-y-0.5">
        <BookCover book={book} decorative />
      </Link>
      <div className="flex flex-col gap-gutter-sm flex-1 justify-between">
        <div className="flex flex-col gap-0.5 sm:gap-1">
          <Heading className="font-headline text-headline-sm text-light-on-surface line-clamp-2">
            <Link to={bookPath(book)} className={`rounded-sm hover:text-light-primary hover:underline underline-offset-4 ${focusRing}`}>
              {book.title}
            </Link>
          </Heading>
          <p className="font-body text-body-md text-light-on-surface-variant line-clamp-2">
            {book.author}
            <span className="tabular-nums"> · {book.publishedYear}</span>
          </p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-label text-label-sm text-light-on-surface-variant tabular-nums">
            {book.ratingCount > 0 ? (
              <span aria-label={`Rated ${book.rating} out of 5 by ${book.ratingCount} readers`}>
                <span aria-hidden="true" className="text-rating">★</span> {book.rating.toLocaleString('de-DE', { minimumFractionDigits: 1 })}{' '}
                <span className="font-normal">({book.ratingCount.toLocaleString('de-DE')})</span>
              </span>
            ) : (
              <span className="font-normal">No ratings yet</span>
            )}
            {book.bestseller && (
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-light-tertiary-container text-light-on-tertiary-container">
                <span aria-hidden="true" className="material-symbols-outlined text-[14px]">local_fire_department</span>
                Bestseller
              </span>
            )}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-1">
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-sm bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm">
              {book.category}
            </span>
            <span className="font-label text-label-lg text-light-primary tabular-nums">{formatPrice(book.priceCents)}</span>
          </div>
        </div>
        <BuyActions book={book} />
      </div>
    </article>
  );
});
