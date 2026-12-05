import { Link } from 'react-router-dom';
import { GENRE_TONE, TONES } from '../lib/covers';
import { focusRing } from './ui';

/** Colored genre tile linking to the filtered catalog (Home "Browse by genre", empty states). */
export function GenreTile({ genre, count, large = false }: { genre: string; count?: number; large?: boolean }) {
  const t = TONES[GENRE_TONE[genre] ?? 'fiction'];
  return (
    <Link
      to={`/books?genre=${encodeURIComponent(genre)}`}
      className={`group overflow-hidden border border-light-outline-variant ${t.bg} text-paper-ink flex flex-col justify-between min-h-24 hover:brightness-110 ${focusRing} transition duration-state-change ease-state-change ${
        large ? 'rounded-xl shadow-sm' : 'rounded-md'
      }`}
    >
      <div className={`h-2 ${t.band} w-full`} />
      <div className="p-gutter-md flex flex-col gap-1">
        <span className={`font-headline text-paper-ink ${large ? 'text-headline-md' : 'text-headline-sm'}`}>{genre}</span>
        {count !== undefined && (
          <span className="font-body text-body-md text-paper-ink/90">
            {count} {count === 1 ? 'book' : 'books'}
          </span>
        )}
      </div>
    </Link>
  );
}
