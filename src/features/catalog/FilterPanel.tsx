import { useEffect, useId, useState, type ReactNode } from 'react';
import { Icon } from '../../components/Icon';
import { focusRing } from '../../components/ui';
import { PRICE_PRESETS, RATING_OPTIONS, YEAR_PRESETS, sameRange, type Range, type RangePreset } from './catalogParams';

const numberCls = `w-full min-w-0 min-h-11 rounded-md bg-light-surface border border-light-outline-variant px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-outline tabular-nums ${focusRing} focus-visible:border-light-primary`;
const optionRow = 'flex items-center gap-3 min-h-11 cursor-pointer rounded-sm font-body text-body-md text-light-on-surface hover:text-light-primary';
const control = 'w-5 h-5 shrink-0 accent-light-primary cursor-pointer';

/** "Any" + quick-pick radios + a custom min–max with an Apply button (the pattern most shops use). */
function RangeFilter({
  name,
  value,
  presets,
  onChange,
  unit,
  step,
  fromLabel,
  toLabel,
  onDone,
}: {
  name: string;
  value: Range;
  presets: RangePreset[];
  onChange: (r: Range) => void;
  unit?: string;
  step: string;
  fromLabel: string;
  toLabel: string;
  /** Called after a choice is made (closes the dropdown). */
  onDone?: () => void;
}) {
  const ids = useId();
  const [from, setFrom] = useState(value.from?.toString() ?? '');
  const [to, setTo] = useState(value.to?.toString() ?? '');
  // Follow the URL (Clear filters, back button, choosing a preset).
  useEffect(() => {
    setFrom(value.from?.toString() ?? '');
    setTo(value.to?.toString() ?? '');
  }, [value.from, value.to]);

  const isAny = value.from === undefined && value.to === undefined;
  const isPreset = presets.some((p) => sameRange(p, value));
  const parse = (s: string) => (s.trim() === '' || !Number.isFinite(Number(s)) || Number(s) < 0 ? undefined : Number(s));

  return (
    <>
      <label className={optionRow}>
        <input type="radio" name={name} checked={isAny} onChange={() => { onChange({}); onDone?.(); }} className={control} />
        Any
      </label>
      {presets.map((p) => (
        <label key={p.label} className={optionRow}>
          <input type="radio" name={name} checked={sameRange(p, value)} onChange={() => { onChange({ from: p.from, to: p.to }); onDone?.(); }} className={control} />
          {p.label}
        </label>
      ))}
      {/* From – To get the whole row; Apply sits on its own line below. */}
      <form
        className="flex flex-col gap-gutter-xs pt-gutter-xs"
        onSubmit={(e) => {
          e.preventDefault();
          let a = parse(from);
          let b = parse(to);
          if (a !== undefined && b !== undefined && a > b) [a, b] = [b, a];
          onChange({ from: a, to: b });
          onDone?.();
        }}
      >
        <div className="flex items-center gap-gutter-xs">
          <label htmlFor={`${ids}-from`} className="sr-only">
            {fromLabel}
          </label>
          <input id={`${ids}-from`} type="number" inputMode="decimal" min={0} step={step} placeholder={unit ? `From ${unit}` : 'From'} value={from} onChange={(e) => setFrom(e.target.value)} className={`${numberCls} flex-1`} />
          <span aria-hidden="true" className="text-light-on-surface-variant">
            –
          </span>
          <label htmlFor={`${ids}-to`} className="sr-only">
            {toLabel}
          </label>
          <input id={`${ids}-to`} type="number" inputMode="decimal" min={0} step={step} placeholder={unit ? `To ${unit}` : 'To'} value={to} onChange={(e) => setTo(e.target.value)} className={`${numberCls} flex-1`} />
        </div>
        <button
          type="submit"
          className={`w-full min-h-11 px-4 rounded-full bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface hover:border-light-primary ${focusRing}`}
        >
          Apply
        </button>
      </form>
      {!isAny && !isPreset && <p className="font-body text-[0.875rem] leading-5 text-light-on-surface-variant">Custom range applied</p>}
    </>
  );
}


const GENRES_COLLAPSED = 8;
const linkBtn = `self-start min-h-11 px-1 rounded-sm font-label text-label-md text-light-primary underline underline-offset-4 ${focusRing}`;

/** Collapsible filter group (open by default); the header shows how many options are on. */
function Section({ title, activeCount = 0, first = false, children }: { title: string; activeCount?: number; first?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  const bodyId = useId();
  return (
    <section className={first ? '' : 'border-t border-light-divider'}>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((o) => !o)}
          className={`w-full flex items-center justify-between gap-2 min-h-12 py-2 rounded-sm text-left font-headline text-headline-sm text-light-on-surface hover:text-light-primary ${focusRing}`}
        >
          <span className="flex items-center gap-2">
            {title}
            {activeCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm tabular-nums">
                {activeCount}
              </span>
            )}
          </span>
          <Icon name={open ? 'expand_less' : 'expand_more'} className="text-light-on-surface-variant" />
        </button>
      </h3>
      <div id={bodyId} hidden={!open} className="pb-gutter-md">
        <div className="flex flex-col">{children}</div>
      </div>
    </section>
  );
}

export interface FilterState {
  genres: string[];
  year: Range;
  price: Range;
  minRating?: number;
  bestseller: boolean;
}

/** Left column on desktop (behind a "Filters" button on phones): genre, popularity, year, price. */
export function FilterPanel({
  genres,
  counts,
  value,
  onChange,
  onClearAll,
}: {
  genres: string[];
  counts?: Record<string, number>;
  value: FilterState;
  onChange: (patch: Partial<FilterState>) => void;
  onClearAll: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const { genres: selected, year, price, minRating, bestseller } = value;
  // Selected genres stay visible even when the list is collapsed.
  const visible = showAll ? genres : genres.filter((g, i) => i < GENRES_COLLAPSED || selected.includes(g));
  const has = (r: Range) => r.from !== undefined || r.to !== undefined;
  const total = selected.length + (bestseller ? 1 : 0) + (minRating !== undefined ? 1 : 0) + (has(year) ? 1 : 0) + (has(price) ? 1 : 0);

  return (
    <div className="flex flex-col">
      <div className="hidden md:flex items-center justify-between gap-2 pb-gutter-xs border-b border-light-divider">
        <h2 className="font-headline text-headline-md text-light-on-surface">Filters</h2>
        {total > 0 && (
          <button type="button" onClick={onClearAll} className={linkBtn}>
            Clear all
          </button>
        )}
      </div>

      <Section title="Genre" activeCount={selected.length} first>
        <ul aria-label="Genres" className="flex flex-col">
          {visible.map((g) => (
            <li key={g}>
              <label className={optionRow}>
                <input
                  type="checkbox"
                  checked={selected.includes(g)}
                  onChange={(e) => onChange({ genres: e.target.checked ? [...selected, g] : selected.filter((x) => x !== g) })}
                  className={control}
                />
                <span className="flex-1">{g}</span>
                {/* Same 24 px box as the group's expand arrow, so the counts line up under it. */}
                {counts?.[g] !== undefined && <span aria-hidden="true" className="w-6 shrink-0 text-center font-label text-label-sm text-light-on-surface-variant tabular-nums">{counts[g]}</span>}
              </label>
            </li>
          ))}
        </ul>
        {genres.length > GENRES_COLLAPSED && (
          <button type="button" aria-expanded={showAll} onClick={() => setShowAll((s) => !s)} className={linkBtn}>
            {showAll ? 'Show fewer' : `Show all ${genres.length} genres`}
          </button>
        )}
      </Section>

      <Section title="Popularity" activeCount={(bestseller ? 1 : 0) + (minRating !== undefined ? 1 : 0)}>
        <label className={optionRow}>
          <input type="checkbox" checked={bestseller} onChange={(e) => onChange({ bestseller: e.target.checked })} className={control} />
          <span className="flex-1">Bestsellers only</span>
          <Icon name="local_fire_department" className="text-light-tertiary text-[1.25rem]" />
        </label>
        <p className="font-label text-label-md text-light-on-surface-variant pt-gutter-sm">Reader rating</p>
        <label className={optionRow}>
          <input type="radio" name="rating" checked={minRating === undefined} onChange={() => onChange({ minRating: undefined })} className={control} />
          Any rating
        </label>
        {RATING_OPTIONS.map((r) => (
          <label key={r} className={optionRow}>
            <input type="radio" name="rating" checked={minRating === r} onChange={() => onChange({ minRating: r })} className={control} />
            <span>
              <span aria-hidden="true" className="text-rating">★ </span>
              {r.toLocaleString('de-DE')} &amp; up
            </span>
          </label>
        ))}
      </Section>

      <Section title="Published" activeCount={has(year) ? 1 : 0}>
        <RangeFilter name="year" value={year} presets={YEAR_PRESETS} onChange={(r) => onChange({ year: r })} step="1" fromLabel="Published from year" toLabel="Published up to year" />
      </Section>

      <Section title="Price" activeCount={has(price) ? 1 : 0}>
        <RangeFilter name="price" value={price} presets={PRICE_PRESETS} onChange={(r) => onChange({ price: r })} unit="€" step="0.01" fromLabel="Price from (euros)" toLabel="Price to (euros)" />
      </Section>
    </div>
  );
}
