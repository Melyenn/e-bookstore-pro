import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Book } from '../../api/types';
import { BookCover } from '../../components/BookCover';
import { GenreTile } from '../../components/GenreTile';
import { HScroll } from '../../components/HScroll';
import { Icon } from '../../components/Icon';
import { SearchField } from '../../components/SearchField';
import { BookCardSkeleton, SkeletonBlock } from '../../components/Skeleton';
import { btn, focusRing } from '../../components/ui';
import { bookPath } from '../../lib/bookPath';
import { formatPrice } from '../../lib/formatPrice';
import { COVERS, type RealCover } from '../../lib/realCovers';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { BuyActions } from '../cart/BuyActions';
import { BestsellerMark } from '../catalog/BookCard';
import { useBooks, useGenres } from '../catalog/queries';


/** Hero: five real covers from the catalog, casually stacked (desktop) or three tilted (mobile). */
const HERO: { book: RealCover; cls: string; size: 'sm' | 'md' | 'lg' }[] = [
  { book: COVERS.housemaid, cls: '-rotate-6 -translate-x-[180px] translate-y-3', size: 'sm' },
  { book: COVERS.weddingPeople, cls: 'rotate-6 translate-x-[180px] translate-y-2', size: 'sm' },
  { book: COVERS.fourthWing, cls: '-rotate-3 -translate-x-[96px] -translate-y-2 z-10', size: 'md' },
  { book: COVERS.greatBig, cls: 'rotate-3 translate-x-[100px] -translate-y-1 z-10', size: 'md' },
  { book: COVERS.onyxStorm, cls: 'z-20 shadow-lg', size: 'lg' },
];

const sizeCls = { sm: 'w-40', md: 'w-44', lg: 'w-48' } as const;

function HeroCovers() {
  return (
    <>
      {/* Desktop: five casually stacked covers */}
      <div className="hidden lg:flex lg:col-span-6 items-center justify-center py-gutter-md" aria-hidden="true">
        <div className="relative w-full max-w-lg h-80 flex items-center justify-center">
          {HERO.map((c) => (
            <img
              key={c.book.id}
              src={c.book.coverImage}
              alt=""
              // The front cover is the page's largest image (LCP): fetch it first.
              fetchPriority={c.size === 'lg' ? 'high' : undefined}
              className={`absolute ${sizeCls[c.size]} aspect-[2/3] object-cover rounded-md shadow-md border border-light-outline-variant ${c.cls}`}
            />
          ))}
        </div>
      </div>
      {/* Mobile / tablet: three tilted covers above the headline */}
      <div className="flex lg:hidden items-center justify-center gap-gutter-sm pt-gutter-xs order-first" aria-hidden="true">
        {[HERO[2], HERO[4], HERO[3]].map((c, i) => (
          <img
            key={c.book.id}
            src={c.book.coverImage}
            alt=""
            className={`${i === 1 ? 'w-28 shadow-md z-10' : 'w-24 shadow-sm translate-y-1'} ${i === 0 ? '-rotate-6' : i === 2 ? 'rotate-6' : ''} aspect-[2/3] object-cover rounded-md border border-light-outline-variant`}
          />
        ))}
      </div>
    </>
  );
}

function SectionHead({ id, title, subtitle, link }: { id: string; title: string; subtitle?: string; link: { to: string; label: string } }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-gutter-xs sm:gap-gutter-md">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="font-headline text-headline-md md:text-headline-lg text-light-on-surface">
          {title}
        </h2>
        {subtitle && <p className="font-body text-body-md text-light-on-surface-variant">{subtitle}</p>}
      </div>
      <Link to={link.to} className={`${btn.link} self-start sm:self-auto`}>
        {link.label}
      </Link>
    </div>
  );
}

/** Smaller book card for the Home shelves; a horizontal swipe row on mobile, a grid from md up. */
function ShelfCard({ book, large }: { book: Book; large?: boolean }) {
  return (
    <article className={`shrink-0 snap-start min-w-0 ${large ? 'w-56 md:w-auto' : 'w-40 md:w-auto'} flex flex-col gap-gutter-sm h-full`}>
      <div className="relative transition-transform duration-state-change hover:-translate-y-0.5">
        <Link to={bookPath(book)} tabIndex={-1} aria-hidden="true" className="block">
          <BookCover book={book} size={large ? 'card' : 'compact'} decorative />
        </Link>
        {book.bestseller && <BestsellerMark className="absolute top-2 right-2 pointer-events-none" />}
      </div>
      {/* One line per field ("…" when too long), so every card on the shelf keeps the same frame. */}
      <div className="flex flex-col gap-gutter-sm flex-1 justify-between min-w-0">
        <div className={large ? 'flex items-baseline justify-between gap-2 min-w-0' : 'flex flex-col min-w-0'}>
          <div className="min-w-0">
            <h3 className="font-headline text-headline-sm text-light-on-surface truncate" title={book.title}>
              <Link to={bookPath(book)} className={`rounded-sm hover:text-light-primary hover:underline underline-offset-4 ${focusRing}`}>
                {book.title}
              </Link>
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant truncate" title={book.author}>
              {book.author}
            </p>
          </div>
          <span className={`font-label ${large ? 'text-label-lg' : 'text-label-md'} text-light-primary tabular-nums shrink-0`}>
            {formatPrice(book.priceCents)}
          </span>
        </div>
        <BuyActions book={book} />
      </div>
    </article>
  );
}

function Shelf({ books, isPending, isError, onRetry, large, count, label }: { books?: Book[]; isPending: boolean; isError: boolean; onRetry: () => void; large?: boolean; count: number; label: string }) {
  const grid = large ? 'md:grid-cols-2 lg:grid-cols-4 md:gap-gutter-lg' : 'md:grid-cols-3 lg:grid-cols-6';
  if (isError) {
    return (
      <p role="alert" className="font-body text-body-md text-light-on-surface-variant">
        These books couldn't be loaded.{' '}
        <button type="button" onClick={onRetry} className={`${btn.link} min-h-0`}>
          Retry
        </button>
      </p>
    );
  }
  return (
    <HScroll
      label={label}
      className="-mx-gutter-md md:mx-0"
      scrollerClassName={`flex gap-gutter-md overflow-x-auto no-scrollbar px-gutter-md scroll-px-gutter-md snap-x snap-mandatory md:px-0 md:grid ${grid} md:overflow-visible items-stretch`}
    >
      {isPending || !books
        ? Array.from({ length: count }, (_, i) => (
            <div key={i} className={`shrink-0 ${large ? 'w-56' : 'w-40'} md:w-auto`}>
              <BookCardSkeleton index={i} />
            </div>
          ))
        : books.map((b) => (
            <ShelfCard key={b.id} book={b} large={large} />
          ))}
    </HScroll>
  );
}

export function HomePage() {
  useDocumentTitle('');
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [showAllGenres, setShowAllGenres] = useState(false);
  const genres = useGenres();
  // The six best-selling books right now (same ranking as "Popular" in the catalog).
  const bestsellers = useBooks({ bestseller: true, sort: 'popular', limit: 6 });

  return (
    <>
      {/* 1. Hero */}
      <section className="border-b border-light-outline-variant">
        <div className="max-w-wide mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl md:py-section grid grid-cols-1 lg:grid-cols-12 items-center gap-gutter-lg md:gap-gutter-xl">
          <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs md:gap-gutter-sm text-center lg:text-left">
              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
                Every evening deserves a good story.
              </h1>
              <p className="font-body text-body-md md:text-body-lg text-light-on-surface-variant text-pretty">
                Calmly curated digital books, ready for your reader in one click.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
              <SearchField
                id="hero-search"
                value={q}
                onChange={setQ}
                onSubmit={() => navigate(q.trim() ? `/books?q=${encodeURIComponent(q.trim())}` : '/books')}
                className="flex-1"
                inputClassName="min-h-11 py-2.5"
              />
              <Link to="/books" className={`${btn.primary} min-h-11 py-2.5 shrink-0`}>
                Browse all books
              </Link>
            </div>
          </div>
          <HeroCovers />
        </div>
      </section>

      {/* 2. Quote */}
      <section className="bg-light-surface-container-low border-b border-light-outline-variant">
        <figure className="max-w-4xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl md:py-section text-center flex flex-col gap-gutter-xs md:gap-gutter-sm">
          <blockquote className="font-headline text-headline-sm md:text-headline-lg text-light-on-surface italic text-balance">
            “A book must be the axe for the frozen sea within us.”
          </blockquote>
          <figcaption className="font-body text-body-md text-light-on-surface-variant">— Franz Kafka, 1904</figcaption>
        </figure>
      </section>

      {/* 3. Browse by genre */}
      <section id="genres" aria-labelledby="genres-title" className="max-w-wide w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl md:py-section flex flex-col gap-gutter-md md:gap-gutter-lg border-b border-light-outline-variant scroll-mt-20">
        <SectionHead id="genres-title" title="Browse by genre" link={{ to: '/books', label: 'See all books →' }} />
        {genres.isError ? (
          <p role="alert" className="font-body text-body-md text-light-on-surface-variant">
            Genres couldn't be loaded.{' '}
            <button type="button" onClick={() => genres.refetch()} className={`${btn.link} min-h-0`}>
              Retry
            </button>
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-gutter-sm md:gap-gutter-md">
              {genres.isPending
                ? Array.from({ length: 10 }, (_, i) => <SkeletonBlock key={i} className="min-h-24 rounded-md" />)
                : genres.data.items.map((g, i) => (
                    <div key={g} className={!showAllGenres && i >= 8 ? 'hidden md:block' : undefined}>
                      <GenreTile genre={g} count={genres.data.counts[g]} />
                    </div>
                  ))}
            </div>
            {!showAllGenres && genres.data && genres.data.items.length > 8 && (
              <button type="button" onClick={() => setShowAllGenres(true)} className={`md:hidden ${btn.secondary} w-full`}>
                Show all {genres.data.items.length} genres
              </button>
            )}
          </>
        )}
      </section>

      {/* 4. Bestsellers */}
      <section aria-labelledby="bestsellers-title" className="max-w-wide w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl md:py-section flex flex-col gap-gutter-md md:gap-gutter-lg border-b border-light-outline-variant">
        <SectionHead id="bestsellers-title" title="Bestsellers" subtitle="Goodreads' most-read books of 2025" link={{ to: '/books?bestseller=true', label: 'See all bestsellers →' }} />
        <Shelf books={bestsellers.data?.items} isPending={bestsellers.isPending} isError={bestsellers.isError} onRetry={() => bestsellers.refetch()} count={6} label="bestsellers" />
      </section>

      {/* 5. Three small promises */}
      <section aria-label="Bookshop promises" className="max-w-wide w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl">
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm md:gap-gutter-lg">
          {[
            ['menu_book', 'Browse freely – no account needed'],
            ['bolt', 'Digital editions – nothing to ship'],
          ].map(([icon, text]) => (
            <li key={icon} className="flex items-center gap-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant px-gutter-lg py-gutter-md">
              <Icon name={icon} className="text-light-primary shrink-0" />
              <span className="font-body text-body-md text-light-on-surface">{text}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
