import { Icon } from '../../components/Icon';
import { btn, focusRing } from '../../components/ui';

/** 1 … 4 5 6 … 9: always first, last, current ±1. */
export function pageList(current: number, total: number): (number | '…')[] {
  const pages = new Set([1, total, current - 1, current, current + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...pages].sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(p - sorted[i - 1] === 2 ? p - 1 : '…');
    out.push(p);
  });
  return out;
}

const num = `inline-flex items-center justify-center min-w-11 min-h-11 px-3 py-2 rounded-full font-label text-label-md tabular-nums ${focusRing}`;

export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  if (totalPages <= 1) return null;
  const prevDisabled = page <= 1;
  const nextDisabled = page >= totalPages;
  const mobileLink = `inline-flex items-center min-h-11 px-2 font-label text-label-md underline underline-offset-4 rounded-sm ${focusRing}`;

  return (
    <nav aria-label="Catalog pagination" className="flex items-center justify-center gap-gutter-sm pt-gutter-md md:pt-gutter-lg border-t border-light-outline-variant">
      {/* Desktop / tablet: numbered */}
      <div className="hidden sm:flex items-center gap-gutter-sm">
        <button type="button" disabled={prevDisabled} onClick={() => onChange(page - 1)} className={`${btn.secondary} disabled:bg-light-surface-container disabled:text-light-on-surface-variant disabled:cursor-not-allowed disabled:hover:border-light-outline-variant`}>
          <Icon name="chevron_left" />
          Previous
        </button>
        {pageList(page, totalPages).map((p, i) =>
          p === '…' ? (
            <span key={`gap-${i}`} className="inline-flex items-center justify-center min-w-8 min-h-11 font-body text-body-md text-light-on-surface-variant" aria-hidden="true">
              …
            </span>
          ) : p === page ? (
            <button key={p} type="button" aria-current="page" aria-label={`Page ${p}, current page`} className={`${num} bg-light-primary text-light-on-primary`}>
              {p}
            </button>
          ) : (
            <button key={p} type="button" onClick={() => onChange(p)} aria-label={`Page ${p}`} className={`${num} bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:border-light-primary`}>
              {p}
            </button>
          ),
        )}
        <button type="button" disabled={nextDisabled} onClick={() => onChange(page + 1)} className={`${btn.secondary} disabled:bg-light-surface-container disabled:text-light-on-surface-variant disabled:cursor-not-allowed disabled:hover:border-light-outline-variant`}>
          Next
          <Icon name="chevron_right" />
        </button>
      </div>
      {/* Mobile: Previous · Page 2 of 6 · Next */}
      <div className="flex sm:hidden items-center gap-gutter-sm">
        <button type="button" disabled={prevDisabled} onClick={() => onChange(page - 1)} className={`${mobileLink} text-light-primary disabled:text-light-outline disabled:no-underline`}>
          Previous
        </button>
        <span className="font-body text-body-md text-light-on-surface-variant" aria-hidden="true">·</span>
        <span className="font-body text-body-md text-light-on-surface tabular-nums" aria-live="polite">
          Page {page} of {totalPages}
        </span>
        <span className="font-body text-body-md text-light-on-surface-variant" aria-hidden="true">·</span>
        <button type="button" disabled={nextDisabled} onClick={() => onChange(page + 1)} className={`${mobileLink} text-light-primary disabled:text-light-outline disabled:no-underline`}>
          Next
        </button>
      </div>
    </nav>
  );
}
