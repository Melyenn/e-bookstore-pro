import { useEffect, useRef } from 'react';
import { focusRing } from '../../components/ui';

const base = `shrink-0 inline-flex items-center justify-center min-h-11 px-4 md:px-5 py-2 rounded-full font-label text-label-md ${focusRing} transition-colors duration-state-change ease-state-change`;
const off = 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:border-light-primary';
const on = 'bg-light-primary text-light-on-primary border border-light-primary';

/** Horizontally scrollable genre filter (All + 20 genres); the active chip is scrolled into view. */
export function GenreChips({ genres, active, onSelect }: { genres: string[]; active: string; onSelect: (g: string) => void }) {
  const activeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [active]);

  return (
    <div
      role="group"
      aria-label="Filter by genre"
      className="flex items-center gap-gutter-sm overflow-x-auto no-scrollbar py-1 -mx-gutter-md px-gutter-md md:mx-0 md:px-1 scroll-px-gutter-md"
    >
      {['All', ...genres].map((g) => {
        const selected = g === active || (g === 'All' && !active);
        return (
          <button
            key={g}
            ref={selected ? activeRef : undefined}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(g === 'All' ? '' : g)}
            className={`${base} ${selected ? on : off}`}
          >
            {g}
          </button>
        );
      })}
    </div>
  );
}
