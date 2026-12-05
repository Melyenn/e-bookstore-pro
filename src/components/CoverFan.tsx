import { BookCover } from './BookCover';
import { COVERS, type RealCover } from '../lib/realCovers';

type FanBook = RealCover;

/** Three tilted 120 × 180 real covers, the illustration used on empty, error, success and sign-up screens. */
export const FAN_DEFAULT: [FanBook, FanBook, FanBook] = [COVERS.housemaid, COVERS.onyxStorm, COVERS.weddingPeople];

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
      <BookCover decorative size="anchor" book={left} className={`shadow-md ${l}`} />
      <BookCover decorative size="anchor" book={mid} className="shadow-lg z-10" />
      <BookCover decorative size="anchor" book={right} className={`shadow-md ${r}`} />
      {children}
    </div>
  );
}
