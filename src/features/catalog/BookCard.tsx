import { memo } from 'react';
import { Link } from 'react-router-dom';
import type { Book } from '../../api/types';
import { BookCover } from '../../components/BookCover';
import { focusRing } from '../../components/ui';
import { formatPrice } from '../../lib/formatPrice';

const addCls = `w-full min-h-11 px-3 sm:px-4 py-2 rounded-full font-label text-label-md ${focusRing} transition-colors duration-state-change ease-state-change`;
const idle = 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-primary hover:text-light-on-primary hover:border-light-primary';
const added = 'bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-primary-container';

/** card-action from the catalog design: cover, title, author, genre tag, price, add-to-cart. */
export const BookCard = memo(function BookCard({
  book,
  inCart,
  onAdd,
  headingLevel = 'h2',
}: {
  book: Book;
  inCart: boolean;
  onAdd: (book: Book) => void;
  headingLevel?: 'h2' | 'h3';
}) {
  const Heading = headingLevel;
  return (
    <article className="flex flex-col gap-gutter-sm sm:gap-gutter-md h-full">
      <BookCover book={book} />
      <div className="flex flex-col gap-gutter-sm flex-1 justify-between">
        <div className="flex flex-col gap-0.5 sm:gap-1">
          <Heading className="font-headline text-headline-sm text-light-on-surface line-clamp-2">{book.title}</Heading>
          <p className="font-body text-body-md text-light-on-surface-variant line-clamp-2">{book.author}</p>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-1">
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-sm bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm">
              {book.category}
            </span>
            <span className="font-label text-label-lg text-light-primary tabular-nums">{formatPrice(book.priceCents)}</span>
          </div>
        </div>
        {inCart ? (
          <Link to="/cart" className={`${addCls} ${added} inline-flex items-center justify-center`} aria-label={`${book.title} is in your cart. View cart`}>
            In cart ✓
          </Link>
        ) : (
          <button type="button" onClick={() => onAdd(book)} className={`${addCls} ${idle}`} aria-label={`Add ${book.title} to cart`}>
            Add to cart
          </button>
        )}
      </div>
    </article>
  );
});
