import { TONES, bookTone, shortTitle, surname, type Tone } from '../lib/covers';

interface CoverBook {
  id: number;
  title: string;
  author: string;
  category: string;
  coverImage?: string | null;
}

type Size = 'card' | 'compact' | 'anchor' | 'thumb' | 'line';

/**
 * Typographic two-tone cover (design: "solid or two-tone color block, title in Newsreader,
 * author in small caps"). Real cover art is used instead when `coverImage` is set.
 * Exposed to assistive tech as an image labelled with title and author.
 */
export function BookCover({
  book,
  size = 'card',
  tone,
  decorative = false,
  className = '',
}: {
  book: CoverBook;
  size?: Size;
  tone?: Tone;
  decorative?: boolean;
  className?: string;
}) {
  const t = TONES[tone ?? bookTone(book.id)];
  const a11y = decorative
    ? ({ 'aria-hidden': true } as const)
    : ({ role: 'img', 'aria-label': `Cover of ${book.title} by ${book.author}` } as const);

  if (book.coverImage) {
    // Real cover art: same footprint as the typographic cover for each size.
    const box = { card: 'w-full', compact: 'w-full', anchor: 'w-cover-anchor', thumb: 'w-12', line: 'w-20' }[size];
    return (
      <img
        src={book.coverImage}
        alt={decorative ? '' : `Cover of ${book.title} by ${book.author}`}
        aria-hidden={decorative || undefined}
        loading="lazy"
        decoding="async"
        className={`${box} aspect-[2/3] object-cover ${size === 'thumb' ? 'rounded-sm' : 'rounded-md'} shadow-sm border border-light-outline-variant bg-light-surface-container shrink-0 ${className}`}
      />
    );
  }

  if (size === 'line') {
    // 80 px wide (≈120 px tall) covers for cart lines: band, title, author surname.
    return (
      <div
        {...a11y}
        className={`w-20 aspect-[2/3] rounded-md overflow-hidden shadow-sm border border-light-outline-variant ${t.bg} text-paper-ink flex flex-col shrink-0 ${className}`}
      >
        <div className={`h-1/4 ${t.band}`} />
        <div className="flex-1 p-2 flex flex-col justify-between gap-1 overflow-hidden">
          <span className="font-headline text-label-md leading-tight text-paper-ink line-clamp-4 [overflow-wrap:anywhere]">{book.title}</span>
          <span className="font-headline text-label-sm small-caps text-paper-ink line-clamp-1">{surname(book.author)}</span>
        </div>
      </div>
    );
  }

  if (size === 'thumb') {
    return (
      <div
        {...a11y}
        className={`w-12 aspect-[2/3] rounded-sm overflow-hidden shadow-sm border border-light-outline-variant ${t.bg} text-paper-ink flex flex-col shrink-0 ${className}`}
      >
        <div className={`h-1/3 ${t.band}`} />
        <div className="flex-1 p-1.5 flex flex-col justify-between overflow-hidden">
          <span className="font-headline text-label-sm leading-none tracking-normal text-paper-ink line-clamp-3 [overflow-wrap:anywhere]">{shortTitle(book.title)}</span>
        </div>
      </div>
    );
  }

  if (size === 'anchor') {
    // 120 × 180 px covers used in fanned stacks (empty, error, success, sign-up panels).
    return (
      <div
        {...a11y}
        className={`w-cover-anchor aspect-[2/3] rounded-md border border-light-outline-variant ${t.bg} text-paper-ink flex flex-col ${className}`}
      >
        <div className={`h-1/3 ${t.band} px-3 py-2 text-left`}>
          <span className="font-label text-label-sm uppercase text-paper-ink line-clamp-2">{book.category}</span>
        </div>
        <div className="flex-1 px-3 py-2 flex flex-col justify-between text-left">
          <p className="font-headline text-label-lg text-paper-ink line-clamp-3">{book.title}</p>
          <p className="font-headline text-label-sm small-caps text-paper-ink">{surname(book.author)}</p>
        </div>
      </div>
    );
  }

  const compact = size === 'compact';
  return (
    <div
      {...a11y}
      className={`aspect-[2/3] rounded-md overflow-hidden shadow-sm border border-light-outline-variant flex flex-col ${t.bg} text-paper-ink ${className}`}
    >
      <div className={`h-1/3 ${t.band} ${compact ? 'px-3 py-2.5' : 'px-3 py-2.5 sm:px-5 sm:py-4'} flex items-start`}>
        <span className="font-label text-label-sm uppercase text-paper-ink line-clamp-2">{book.category}</span>
      </div>
      <div className={`flex-1 ${compact ? 'px-3 py-3' : 'px-3 py-3 sm:px-5 sm:py-5'} flex flex-col justify-between gap-2 min-h-0`}>
        <p
          className={`font-headline text-paper-ink text-balance line-clamp-4 ${compact ? 'text-headline-sm' : 'text-headline-sm sm:text-headline-md'}`}
        >
          {book.title}
        </p>
        <div className={compact ? '' : 'sm:pt-3 sm:border-t sm:border-paper-ink/20'}>
          <p className={`font-headline small-caps text-paper-ink line-clamp-2 ${compact ? 'text-label-sm' : 'text-label-md sm:text-body-md'}`}>
            {book.author}
          </p>
        </div>
      </div>
    </div>
  );
}
