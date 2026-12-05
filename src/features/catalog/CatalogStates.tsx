import { Link } from 'react-router-dom';
import { CoverFan } from '../../components/CoverFan';
import { GenreTile } from '../../components/GenreTile';
import { Icon } from '../../components/Icon';
import { btn, card, focusRing } from '../../components/ui';

const SUGGESTED = ['Classics', 'Science Fiction', 'German Literature', 'Literary Fiction', 'Fantasy', 'Philosophy'];

/** No results: one calm message, a way out, and genre suggestions (design: catalog_state_empty). */
export function CatalogEmpty({
  q,
  genre,
  counts,
  onClearSearch,
  onPickGenre,
}: {
  q: string;
  genre: string;
  counts?: Record<string, number>;
  onClearSearch: () => void;
  onPickGenre: (g: string) => void;
}) {
  const title = q ? `No books match '${q}'${genre ? ` in ${genre}` : ''}` : `No books in ${genre || 'the catalog'} yet`;
  const suggestions = SUGGESTED.filter((g) => g !== genre).slice(0, 4);
  return (
    <div className="flex flex-col gap-section">
      <section aria-labelledby="empty-title" className="max-w-lg w-full mx-auto flex flex-col items-center text-center gap-gutter-lg">
        <CoverFan
          books={[
            { title: 'Piranesi', author: 'Susanna Clarke', category: 'Fantasy', tone: 'arch' },
            { title: 'The Hobbit', author: 'J.R.R. Tolkien', category: 'Fantasy', tone: 'fiction' },
            { title: 'A Wizard of Earthsea', author: 'Ursula K. Le Guin', category: 'Fantasy', tone: 'science' },
          ]}
        />
        <div className="flex flex-col gap-gutter-xs">
          <h2 id="empty-title" className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance break-words">
            {title}
          </h2>
          <p className="font-body text-body-lg text-light-on-surface-variant">Check the spelling or try another genre</p>
        </div>
        <button type="button" onClick={onClearSearch} className={`${btn.primary} px-8`}>
          {q ? 'Clear search' : 'Show all books'}
        </button>
        <div className="flex flex-col items-center gap-gutter-sm pt-2">
          <span className="font-body text-body-md text-light-on-surface-variant">Try one of these genres:</span>
          <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
            {suggestions.map((g) => (
              <button key={g} type="button" onClick={() => onPickGenre(g)} className={btn.secondary}>
                {g}
              </button>
            ))}
          </div>
        </div>
      </section>
      <section aria-labelledby="start-genre" className="pt-gutter-xl border-t border-light-outline-variant flex flex-col gap-gutter-lg">
        <div className="flex items-baseline justify-between gap-gutter-md">
          <h2 id="start-genre" className="font-headline text-headline-md text-light-on-surface">
            Start with a genre
          </h2>
          <Link to="/#genres" className={btn.link}>
            See all 20 genres →
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-md">
          {['Literary Fiction', 'Classics', 'German Literature', 'Philosophy'].map((g) => (
            <GenreTile key={g} genre={g} count={counts?.[g]} large />
          ))}
        </div>
      </section>
    </div>
  );
}

/** Calm error card with Retry (design: catalog_state_error). */
export function CatalogError({ message, onRetry, retrying }: { message?: string; onRetry: () => void; retrying?: boolean }) {
  return (
    <section aria-label="Catalog error" className="max-w-lg w-full mx-auto flex flex-col items-center text-center gap-gutter-lg">
      <CoverFan />
      <div
        role="alert"
        className={`w-full ${card} border-l-4 border-l-light-tertiary p-gutter-lg md:p-gutter-xl text-left flex items-start gap-gutter-md`}
      >
        <Icon name="cloud_off" className="text-light-tertiary shrink-0 mt-0.5" />
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-headline-md text-light-on-surface">We couldn't load the books</h2>
          <p className="font-body text-body-md text-light-on-surface-variant">{message || 'Check your connection and try again'}</p>
        </div>
      </div>
      <button type="button" onClick={onRetry} disabled={retrying} className={`${btn.primary} px-8 ${focusRing}`}>
        {retrying ? 'Retrying…' : 'Retry'}
      </button>
    </section>
  );
}
