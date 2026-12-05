import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Book } from '../../api/types';
import { BookCover } from '../../components/BookCover';
import { GenreTile } from '../../components/GenreTile';
import { Icon } from '../../components/Icon';
import { SearchField } from '../../components/SearchField';
import { BookCardSkeleton, SkeletonBlock } from '../../components/Skeleton';
import { btn, focusRing } from '../../components/ui';
import { formatPrice } from '../../lib/formatPrice';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { useCart } from '../cart/CartContext';
import { useAddToCart } from '../cart/useAddToCart';
import { useBooks, useGenres } from '../catalog/queries';
import type { Tone } from '../../lib/covers';

/** Staff picks from the Home design (ids from data/books.json). */
const STAFF_PICK_IDS = [13, 14, 15, 16, 34, 2];

const HERO: { title: string; author: string; category: string; tone: Tone; cls: string; size: 'sm' | 'md' | 'lg' }[] = [
  { title: 'Meditations', author: 'Marcus Aurelius', category: 'Philosophy', tone: 'phil', cls: '-rotate-6 -translate-x-[180px] translate-y-3', size: 'sm' },
  { title: 'Siddhartha', author: 'Hermann Hesse', category: 'German Lit', tone: 'arch', cls: 'rotate-6 translate-x-[180px] translate-y-2', size: 'sm' },
  { title: 'Faust', author: 'J.W. von Goethe', category: 'German Lit', tone: 'essays', cls: '-rotate-3 -translate-x-[96px] -translate-y-2 z-10', size: 'md' },
  { title: 'Duino Elegies', author: 'Rainer Maria Rilke', category: 'Poetry', tone: 'poetry', cls: 'rotate-3 translate-x-[100px] -translate-y-1 z-10', size: 'md' },
  { title: 'The Hobbit', author: 'J.R.R. Tolkien', category: 'Fantasy', tone: 'fiction', cls: 'z-20 shadow-lg', size: 'lg' },
];

const sizeCls = { sm: 'w-40', md: 'w-44', lg: 'w-48' } as const;
const toneBg: Record<Tone, [string, string]> = {
  arch: ['bg-genre-arch', 'bg-genre-arch-sub'],
  history: ['bg-genre-history', 'bg-genre-history-sub'],
  poetry: ['bg-genre-poetry', 'bg-genre-poetry-sub'],
  science: ['bg-genre-science', 'bg-genre-science-sub'],
  phil: ['bg-genre-phil', 'bg-genre-phil-sub'],
  essays: ['bg-genre-essays', 'bg-genre-essays-sub'],
  fiction: ['bg-genre-fiction', 'bg-genre-fiction-sub'],
};

function HeroCovers() {
  return (
    <>
      {/* Desktop: five casually stacked covers */}
      <div className="hidden lg:flex lg:col-span-6 items-center justify-center py-gutter-md" aria-hidden="true">
        <div className="relative w-full max-w-lg h-80 flex items-center justify-center">
          {HERO.map((c) => (
            <div
              key={c.title}
              className={`absolute ${sizeCls[c.size]} aspect-[2/3] rounded-md shadow-md border border-light-outline-variant ${toneBg[c.tone][0]} text-paper-ink flex flex-col ${c.cls}`}
            >
              <div className={`h-1/3 ${toneBg[c.tone][1]} px-3.5 py-3`}>
                <span className="font-label text-label-sm uppercase text-paper-ink">{c.category}</span>
              </div>
              <div className="flex-1 px-3.5 py-3.5 flex flex-col justify-between">
                <p className={`font-headline text-paper-ink ${c.size === 'sm' ? 'text-headline-sm' : 'text-headline-md'}`}>{c.title}</p>
                <p className={`font-headline small-caps text-paper-ink ${c.size === 'sm' ? 'text-label-sm' : 'text-label-md'}`}>{c.author}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* Mobile / tablet: three tilted covers above the headline */}
      <div className="flex lg:hidden items-center justify-center gap-gutter-sm pt-gutter-xs order-first" aria-hidden="true">
        {[HERO[2], HERO[4], HERO[3]].map((c, i) => (
          <div
            key={c.title}
            className={`${i === 1 ? 'w-28 shadow-md z-10' : 'w-24 shadow-sm translate-y-1'} ${i === 0 ? '-rotate-6' : i === 2 ? 'rotate-6' : ''} aspect-[2/3] rounded-md border border-light-outline-variant ${toneBg[c.tone][0]} text-paper-ink flex flex-col`}
          >
            <div className={`h-1/3 ${toneBg[c.tone][1]} px-2 py-1.5`}>
              <span className="font-label text-label-sm uppercase text-paper-ink">{c.category}</span>
            </div>
            <div className="flex-1 px-2 py-2 flex flex-col justify-between">
              <p className={`font-headline text-paper-ink ${i === 1 ? 'text-headline-sm' : 'text-label-md'}`}>{c.title}</p>
              <p className="font-headline text-label-sm small-caps text-paper-ink">{c.author.split(' ').pop()}</p>
            </div>
          </div>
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
function ShelfCard({ book, inCart, onAdd, large }: { book: Book; inCart: boolean; onAdd: (b: Book) => void; large?: boolean }) {
  const cls = `w-full min-h-11 px-3 py-2 rounded-full font-label text-label-md ${focusRing} transition-colors duration-state-change ease-state-change`;
  return (
    <article className={`shrink-0 snap-start ${large ? 'w-56 md:w-auto' : 'w-40 md:w-auto'} flex flex-col gap-gutter-sm h-full`}>
      <BookCover book={book} size={large ? 'card' : 'compact'} />
      <div className="flex flex-col gap-gutter-sm flex-1 justify-between">
        <div className={large ? 'flex items-baseline justify-between gap-2' : 'flex flex-col'}>
          <div>
            <h3 className="font-headline text-headline-sm text-light-on-surface line-clamp-2">{book.title}</h3>
            <p className="font-body text-body-md text-light-on-surface-variant line-clamp-1">{book.author}</p>
          </div>
          <span className={`font-label ${large ? 'text-label-lg' : 'text-label-md'} text-light-primary tabular-nums shrink-0`}>
            {formatPrice(book.priceCents)}
          </span>
        </div>
        {inCart ? (
          <Link to="/cart" className={`${cls} bg-light-primary text-light-on-primary inline-flex items-center justify-center`} aria-label={`${book.title} is in your cart. View cart`}>
            In cart ✓
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => onAdd(book)}
            aria-label={`Add ${book.title} to cart`}
            className={`${cls} bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-primary hover:text-light-on-primary hover:border-light-primary`}
          >
            Add to cart
          </button>
        )}
      </div>
    </article>
  );
}

function Shelf({ books, isPending, isError, onRetry, large, count }: { books?: Book[]; isPending: boolean; isError: boolean; onRetry: () => void; large?: boolean; count: number }) {
  const cart = useCart();
  const addToCart = useAddToCart();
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
    <div className={`flex gap-gutter-md overflow-x-auto no-scrollbar -mx-gutter-md px-gutter-md snap-x snap-mandatory md:mx-0 md:px-0 md:grid ${grid} md:overflow-visible items-stretch`}>
      {isPending || !books
        ? Array.from({ length: count }, (_, i) => (
            <div key={i} className={`shrink-0 ${large ? 'w-56' : 'w-40'} md:w-auto`}>
              <BookCardSkeleton index={i} />
            </div>
          ))
        : books.map((b) => <ShelfCard key={b.id} book={b} inCart={cart.has(b.id)} onAdd={addToCart} large={large} />)}
    </div>
  );
}

export function HomePage() {
  useDocumentTitle('');
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [showAllGenres, setShowAllGenres] = useState(false);
  const genres = useGenres();
  const picks = useBooks({ ids: STAFF_PICK_IDS, limit: 6 });
  const german = useBooks({ genre: 'German Literature', limit: 4 });

  const pickBooks = picks.data && STAFF_PICK_IDS.map((id) => picks.data.items.find((b) => b.id === id)).filter((b): b is Book => Boolean(b));

  return (
    <>
      {/* 1. Hero */}
      <section className="border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl md:py-section grid grid-cols-1 lg:grid-cols-12 items-center gap-gutter-lg md:gap-gutter-xl">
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
      <section id="genres" aria-labelledby="genres-title" className="max-w-7xl w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl md:py-section flex flex-col gap-gutter-md md:gap-gutter-lg border-b border-light-outline-variant scroll-mt-20">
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
            {!showAllGenres && genres.data && (
              <button type="button" onClick={() => setShowAllGenres(true)} className={`md:hidden ${btn.secondary} w-full`}>
                Show all 20 genres
              </button>
            )}
          </>
        )}
      </section>

      {/* 4. Staff picks */}
      <section aria-labelledby="picks-title" className="max-w-7xl w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl md:py-section flex flex-col gap-gutter-md md:gap-gutter-lg border-b border-light-outline-variant">
        <SectionHead id="picks-title" title="Staff picks" link={{ to: '/books', label: 'See all books →' }} />
        <Shelf books={pickBooks} isPending={picks.isPending} isError={picks.isError} onRetry={() => picks.refetch()} count={6} />
      </section>

      {/* 5. From the German shelf */}
      <section aria-labelledby="german-title" className="max-w-7xl w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl md:py-section flex flex-col gap-gutter-md md:gap-gutter-lg border-b border-light-outline-variant">
        <SectionHead
          id="german-title"
          title="From the German shelf"
          subtitle="Classics in English translation"
          link={{ to: '/books?genre=German%20Literature', label: 'Browse German Literature →' }}
        />
        <Shelf books={german.data?.items} isPending={german.isPending} isError={german.isError} onRetry={() => german.refetch()} large count={4} />
      </section>

      {/* 6. Three small promises */}
      <section aria-label="Bookshop promises" className="max-w-7xl w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl">
        <ul className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm md:gap-gutter-lg">
          {[
            ['menu_book', 'Browse freely – no account needed'],
            ['euro', 'Prices in euros'],
            ['lock', 'Secure payment with Stripe'],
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
