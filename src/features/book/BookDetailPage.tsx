import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { ApiError } from '../../api/client';
import type { Book } from '../../api/types';
import { BookCover } from '../../components/BookCover';
import { Icon } from '../../components/Icon';
import { NotFound } from '../../components/NotFound';
import { BookCardSkeleton, SkeletonBlock } from '../../components/Skeleton';
import { btn, card, focusRing } from '../../components/ui';
import { bookPath, parseBookId } from '../../lib/bookPath';
import { formatPrice } from '../../lib/formatPrice';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';
import { BuyActions } from '../cart/BuyActions';
import { BookCard } from '../catalog/BookCard';
import { CatalogError } from '../catalog/CatalogStates';
import { useBook } from '../catalog/queries';
import { RateBook } from './RateBook';

/** "2025-04-22" → "April 22, 2025". */
const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

const genreHref = (g: string) => `/books?genre=${encodeURIComponent(g)}`;
const authorHref = (a: string) => `/books?q=${encodeURIComponent(a)}&in=author`;
const crumbLink = `rounded-sm underline-offset-4 hover:underline hover:text-light-primary ${focusRing}`;

/** A row of book cards under the main block ("More by …", "More in …"). */
function BookRow({ id, title, link, books }: { id: string; title: string; link?: { to: string; label: string }; books: Book[] }) {
  if (books.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-gutter-md md:gap-gutter-lg pt-gutter-xl border-t border-light-outline-variant">
      <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
        <h2 id={id} className="font-headline text-headline-lg text-light-on-surface">
          {title}
        </h2>
        {link && (
          <Link to={link.to} className={btn.link}>
            {link.label}
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-gutter-md md:gap-x-gutter-lg gap-y-gutter-lg items-stretch">
        {books.map((b) => (
          <BookCard key={b.id} book={b} headingLevel="h3" />
        ))}
      </div>
    </section>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading book" className="grid grid-cols-1 md:grid-cols-12 gap-gutter-lg md:gap-gutter-xl">
      <div className="md:col-span-5 lg:col-span-4 max-w-xs w-full mx-auto md:mx-0">
        <BookCardSkeleton />
      </div>
      <div className="md:col-span-7 lg:col-span-8 flex flex-col gap-gutter-md">
        <SkeletonBlock className="h-5 w-32" />
        <SkeletonBlock className="h-12 w-3/4" />
        <SkeletonBlock className="h-6 w-1/2" />
        <SkeletonBlock className="h-10 w-40 mt-gutter-md" />
        <SkeletonBlock className="h-24 w-full mt-gutter-md" />
      </div>
    </div>
  );
}

/** /books/:bookId — e.g. /books/13-the-hobbit (only the leading id is used). */
export function BookDetailPage() {
  const { bookId } = useParams();
  const location = useLocation();
  const id = parseBookId(bookId);
  const { user } = useAuth();
  const query = useBook(id, user?.id);
  const cart = useCart();
  const book = query.data?.book;
  useDocumentTitle(book ? `${book.title} by ${book.author}` : 'Book');

  if (id === null || (query.error instanceof ApiError && query.error.status === 404)) return <NotFound />;

  // Keep the URL readable and canonical (`/books/13` or an old slug → `/books/13-the-hobbit`).
  if (book && location.pathname !== bookPath(book)) {
    return <Navigate to={{ pathname: bookPath(book), search: location.search }} replace />;
  }

  const quantity = book ? cart.quantityOf(book.id) : 0;

  return (
    <div className="max-w-wide w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg md:py-section flex flex-col gap-gutter-xl md:gap-section">
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 font-body text-body-md text-light-on-surface-variant">
          <li>
            <Link to="/books" className={crumbLink}>
              Books
            </Link>
          </li>
          {book && (
            <>
              <li aria-hidden="true">/</li>
              <li>
                <Link to={genreHref(book.category)} className={crumbLink}>
                  {book.category}
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="text-light-on-surface line-clamp-1">
                {book.title}
              </li>
            </>
          )}
        </ol>
      </nav>

      {query.isPending ? (
        <DetailSkeleton />
      ) : query.isError || !book ? (
        <CatalogError message={query.error?.message} onRetry={() => query.refetch()} retrying={query.isFetching} />
      ) : (
        <>
          <article className="grid grid-cols-1 md:grid-cols-12 gap-gutter-lg md:gap-gutter-xl items-start">
            <div className="md:col-span-5 lg:col-span-4 w-full max-w-[18rem] md:max-w-none mx-auto md:mx-0 md:sticky md:top-[calc(theme(spacing.header)+24px)]">
              <BookCover book={book} className="w-full shadow-lg" />
            </div>

            <div className="md:col-span-7 lg:col-span-8 flex flex-col gap-gutter-lg">
              <header className="flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <Link
                    to={genreHref(book.category)}
                    className={`inline-flex items-center px-3 py-1 rounded-sm bg-light-surface-container-low text-light-on-surface-variant font-label text-label-sm uppercase hover:text-light-primary ${focusRing}`}
                  >
                    {book.category}
                  </Link>
                  {book.goodreadsRank && book.goodreadsList && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                      <Icon name="trophy" className="text-[16px]" />
                      #{book.goodreadsRank} most read {book.goodreadsList === 'Overall' ? '' : `in ${book.goodreadsList} `}on Goodreads in 2025
                    </span>
                  )}
                  {book.bestseller && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-light-tertiary-container text-light-on-tertiary-container font-label text-label-sm">
                      <Icon name="local_fire_department" className="text-[16px]" />
                      Bestseller
                    </span>
                  )}
                </div>
                <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">{book.title}</h1>
                <p className="font-body text-body-lg text-light-on-surface-variant">
                  by{' '}
                  <Link to={authorHref(book.author)} className={`text-light-on-surface underline underline-offset-4 hover:text-light-primary rounded-sm ${focusRing}`}>
                    {book.author}
                  </Link>
                </p>
                <p className="flex flex-wrap items-center gap-x-gutter-md gap-y-1 font-body text-body-md text-light-on-surface-variant tabular-nums">
                  {book.ratingCount > 0 ? (
                    <span aria-label={`Rated ${book.rating} out of 5 by ${book.ratingCount.toLocaleString('de-DE')} readers`}>
                      <span aria-hidden="true" className="text-rating">
                        ★
                      </span>{' '}
                      <span className="font-bold text-light-on-surface">{book.rating.toLocaleString('de-DE', { minimumFractionDigits: 1 })}</span> ·{' '}
                      {book.ratingCount.toLocaleString('de-DE')} {book.ratingCount === 1 ? 'rating' : 'ratings'}
                    </span>
                  ) : (
                    <span>No ratings yet</span>
                  )}
                  <span aria-hidden="true">|</span>
                  <span>Published {book.publishedDate ? longDate(book.publishedDate) : book.publishedYear}</span>
                </p>
              </header>

              {/* Buy box */}
              <div className={`${card} p-gutter-md md:p-gutter-lg flex flex-col sm:flex-row sm:items-center gap-gutter-md`}>
                <div className="flex flex-col gap-0.5 sm:flex-1">
                  <span className="font-display text-total-lg text-light-primary tabular-nums">{formatPrice(book.priceCents)}</span>
                  <span className="font-body text-body-md text-light-on-surface-variant">Digital edition · read on any device</span>
                </div>
                <div className="flex flex-col items-stretch sm:items-end gap-gutter-xs">
                  {/* Add to cart (or the − n + stepper) and Buy now: equal halves, same height. */}
                  <div className="w-full sm:w-[20rem]">
                    <BuyActions book={book} />
                  </div>
                  {quantity > 0 && (
                    <Link to="/cart" className={`${btn.link} min-h-9`}>
                      View cart →
                    </Link>
                  )}
                </div>
              </div>

              <section aria-labelledby="about-title" className="flex flex-col gap-gutter-sm">
                <h2 id="about-title" className="font-headline text-headline-md text-light-on-surface">
                  About this book
                </h2>
                <p className="font-body text-body-lg text-light-on-surface max-w-prose text-pretty">{book.description}</p>
              </section>

              <RateBook book={book} myRating={query.data.myRating} />

              <section aria-labelledby="details-title" className="flex flex-col gap-gutter-sm">
                <h2 id="details-title" className="font-headline text-headline-md text-light-on-surface">
                  Details
                </h2>
                <dl className="grid grid-cols-[max-content_1fr] gap-x-gutter-lg gap-y-gutter-xs font-body text-body-md max-w-prose">
                  {[
                    ['Author', <Link key="a" to={authorHref(book.author)} className={`underline underline-offset-4 hover:text-light-primary rounded-sm ${focusRing}`}>{book.author}</Link>],
                    ['Genre', <Link key="g" to={genreHref(book.category)} className={`underline underline-offset-4 hover:text-light-primary rounded-sm ${focusRing}`}>{book.category}</Link>],
                    ['Published', book.publishedDate ? longDate(book.publishedDate) : book.publishedYear],
                    ...(book.publisher ? [['Publisher', book.publisher]] : []),
                    ['Format', 'eBook (digital edition)'],
                    [
                      'Reader rating',
                      book.ratingCount > 0
                        ? `${book.rating.toLocaleString('de-DE', { minimumFractionDigits: 1 })} / 5 (${book.ratingCount.toLocaleString('de-DE')} ${book.ratingCount === 1 ? 'rating' : 'ratings'})`
                        : 'No ratings yet',
                    ],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="contents">
                      <dt className="text-light-on-surface-variant">{k}</dt>
                      <dd className="text-light-on-surface tabular-nums">{v}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>
          </article>

          <BookRow
            id="by-author"
            title={`More by ${book.author}`}
            books={query.data.byAuthor}
            link={{ to: authorHref(book.author), label: 'See all by this author →' }}
          />
          <BookRow id="related" title={`More in ${book.category}`} books={query.data.related} link={{ to: genreHref(book.category), label: `Browse ${book.category} →` }} />
        </>
      )}
    </div>
  );
}
