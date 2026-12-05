import { BookCover } from './BookCover';
import type { Tone } from '../lib/covers';

interface FanBook {
  title: string;
  author: string;
  category: string;
  tone: Tone;
}

/** Three tilted 120 × 180 covers, the illustration used on empty, error, success and sign-up screens. */
export const FAN_DEFAULT: [FanBook, FanBook, FanBook] = [
  { title: 'Siddhartha', author: 'Hermann Hesse', category: 'German Lit', tone: 'history' },
  { title: 'The Hobbit', author: 'J.R.R. Tolkien', category: 'Fantasy', tone: 'fiction' },
  { title: 'Faust', author: 'Johann Wolfgang von Goethe', category: 'German Lit', tone: 'essays' },
];

export function CoverFan({
  books = FAN_DEFAULT,
  tight = false,
  children,
}: {
  books?: [FanBook, FanBook, FanBook];
  /** Overlap the covers more, for narrow panels. */
  tight?: boolean;
  children?: React.ReactNode;
}) {
  const [left, mid, right] = books;
  const l = tight ? '-rotate-6 translate-x-8 translate-y-2' : '-rotate-6 -translate-x-16 translate-y-2';
  const r = tight ? 'rotate-6 -translate-x-8 translate-y-2' : 'rotate-6 translate-x-16 translate-y-2';
  return (
    <div className="relative flex items-center justify-center py-gutter-md h-52 w-full" aria-hidden="true">
      <BookCover decorative size="anchor" tone={left.tone} book={{ id: 0, ...left }} className={`shadow-md ${l}`} />
      <BookCover decorative size="anchor" tone={mid.tone} book={{ id: 0, ...mid }} className="shadow-lg z-10" />
      <BookCover decorative size="anchor" tone={right.tone} book={{ id: 0, ...right }} className={`shadow-md ${r}`} />
      {children}
    </div>
  );
}
