import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { BookSort, SearchField } from '../../api/books';
import { ChoiceMenu } from '../../components/ChoiceMenu';
import { Icon } from '../../components/Icon';
import { BookCardSkeleton } from '../../components/Skeleton';
import { focusRing } from '../../components/ui';
import { formatPrice } from '../../lib/formatPrice';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { BookCard } from './BookCard';
import { CatalogEmpty, CatalogError } from './CatalogStates';
import { FilterPanel, type FilterState } from './FilterPanel';
import { Pagination } from './Pagination';
import { SortMenu } from './SortMenu';
import { DEFAULT_PAGE_SIZE, DEFAULT_SORT, PAGE_SIZES, PRICE_PRESETS, SEARCH_FIELDS, SORT_OPTIONS, YEAR_PRESETS, parseGenres, parseNumber, parsePageSize, parseSearchField, parseSort, sameRange, type Range } from './catalogParams';
import { useBooks, useGenres } from './queries';

const PAGE_SIZE_OPTIONS = PAGE_SIZES.map((n) => ({ value: n as number, label: String(n) }));

/** "Per page 10 ▾": a dropdown whose menu opens right under the button (on every screen size). */
function PageSizePicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-gutter-xs shrink-0">
      <span aria-hidden="true" className="font-label text-label-md text-light-on-surface-variant">
        Per page
      </span>
      <ChoiceMenu
        value={value}
        options={PAGE_SIZE_OPTIONS}
        onChange={onChange}
        heading="Books per page"
        showHeading={false}
        triggerLabel={`Books per page: ${value}`}
        triggerClassName={`inline-flex items-center gap-0.5 min-h-9 pl-3 pr-1.5 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-md tabular-nums hover:border-light-primary ${focusRing}`}
      >
        {(open) => (
          <>
            {value}
            <Icon name="arrow_drop_down" className={`text-[1.5rem] transition-transform duration-state-change ${open ? 'rotate-180' : ''}`} />
          </>
        )}
      </ChoiceMenu>
    </div>
  );
}
const FILTER_KEYS = ['genre', 'q', 'in', 'yearFrom', 'yearTo', 'priceMin', 'priceMax', 'minRating', 'bestseller'] as const;

const pillCls = `inline-flex items-center gap-1.5 min-h-9 pl-3 pr-2 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container border border-light-outline-variant font-label text-label-md hover:border-light-primary ${focusRing}`;

/** Lower/upper bound typed the wrong way round → swap rather than show an error. */
function ordered(a?: number, b?: number): [number | undefined, number | undefined] {
  return a !== undefined && b !== undefined && a > b ? [b, a] : [a, b];
}

function rangeLabel(r: Range, fmt: (n: number) => string, presets: { label: string; from?: number; to?: number }[]): string | null {
  if (r.from === undefined && r.to === undefined) return null;
  const preset = presets.find((p) => sameRange(p, r));
  if (preset) return preset.label;
  if (r.from !== undefined && r.to !== undefined) return r.from === r.to ? fmt(r.from) : `${fmt(r.from)} – ${fmt(r.to)}`;
  return r.from !== undefined ? `from ${fmt(r.from)}` : `up to ${fmt(r.to!)}`;
}

/** Sort buttons on wide screens; Price toggles between low→high and high→low. */
const SORT_BUTTONS: { key: string; label: string; values: BookSort[] }[] = [
  { key: 'popular', label: 'Popular', values: ['popular'] },
  { key: 'rating', label: 'Top rated', values: ['rating'] },
  { key: 'newest', label: 'Newest', values: ['year_desc'] },
  { key: 'price', label: 'Price', values: ['price_asc', 'price_desc'] },
];

const euro = (n: number) => formatPrice(Math.round(n * 100));

/**
 * Desktop filter column: cap its height at "from where it starts on screen to the bottom of the
 * window", so the whole column (and its own scrollbar) is visible without scrolling the page —
 * shorter at first, growing as it sticks under the header.
 */
function useFitToViewport(ref: React.RefObject<HTMLElement>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const desktop = window.matchMedia('(min-width: 768px)');
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!desktop.matches) {
          el.style.maxHeight = '';
          return;
        }
        const top = Math.max(0, el.getBoundingClientRect().top);
        el.style.maxHeight = `${Math.max(240, window.innerHeight - top - 16)}px`;
      });
    };
    fit();
    window.addEventListener('scroll', fit, { passive: true });
    window.addEventListener('resize', fit);
    desktop.addEventListener('change', fit);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', fit);
      window.removeEventListener('resize', fit);
      desktop.removeEventListener('change', fit);
      el.style.maxHeight = '';
    };
  }, [ref]);
}

/**
 * /books — every filter lives in the URL:
 * `?q=&in=&genre=A,B&yearFrom=&yearTo=&priceMin=&priceMax=&minRating=&bestseller=true&sort=&page=`.
 */
export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q')?.trim() ?? '';
  const field = parseSearchField(params.get('in'));
  const genreParam = params.get('genre');
  const selectedGenres = useMemo(() => parseGenres(genreParam), [genreParam]);
  const [yearFrom, yearTo] = ordered(parseNumber(params.get('yearFrom'), { int: true }), parseNumber(params.get('yearTo'), { int: true }));
  const [priceMin, priceMax] = ordered(parseNumber(params.get('priceMin')), parseNumber(params.get('priceMax')));
  const rawRating = parseNumber(params.get('minRating'));
  const minRating = rawRating !== undefined && rawRating <= 5 ? rawRating : undefined;
  const bestseller = params.get('bestseller') === 'true';
  const sort: BookSort = parseSort(params.get('sort'));
  const page = Math.max(1, Number(params.get('page')) || 1);
  const pageSize = parsePageSize(params.get('limit'));
  const year: Range = { from: yearFrom, to: yearTo };
  const price: Range = { from: priceMin, to: priceMax };
  const narrowed = [yearFrom, yearTo, priceMin, priceMax, minRating].some((v) => v !== undefined) || bestseller;
  // Phones: filter sheet closed until asked for. Desktop: the filter column is always shown.
  const [filtersOpen, setFiltersOpen] = useState(false);

  const genres = useGenres();
  const books = useBooks({
    q: q || undefined,
    in: field,
    genres: selectedGenres,
    yearFrom,
    yearTo,
    priceMin,
    priceMax,
    minRating,
    bestseller,
    sort,
    page,
    limit: pageSize,
  });
  const gridTop = useRef<HTMLDivElement>(null);
  const filterCol = useRef<HTMLElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const pageRoot = useRef<HTMLDivElement>(null);
  // Expose the pinned toolbar's height so the filter column and scroll targets sit just below it.
  useLayoutEffect(() => {
    const bar = toolbar.current;
    const root = pageRoot.current;
    if (!bar || !root) return;
    const set = () => root.style.setProperty('--toolbar-h', `${bar.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(bar);
    return () => ro.disconnect();
  }, []);
  useFitToViewport(filterCol);

  useDocumentTitle(selectedGenres.length ? `${selectedGenres.join(', ')} books` : q ? `Search: ${q}` : 'Find your next read');

  const update = useCallback(
    (changes: Record<string, string | null>, { resetPage = true } = {}) => {
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(changes)) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        if (resetPage) next.delete('page');
        return next;
      });
    },
    [setParams],
  );

  const num = (v?: number) => (v === undefined ? null : String(v));
  const setGenres = (gs: string[]) => update({ genre: gs.length ? gs.join(',') : null });
  const setSort = (v: BookSort) => update({ sort: v === DEFAULT_SORT ? null : v });
  // A new page size starts again at page 1 (the old page number would point somewhere else).
  const setPageSize = (n: number) => update({ limit: n === DEFAULT_PAGE_SIZE ? null : String(n) });
  const setField = (f: SearchField) => update({ in: f === 'all' ? null : f });
  const clearAll = () => update(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])));
  const clearFilters = () => update(Object.fromEntries(FILTER_KEYS.filter((k) => k !== 'q' && k !== 'in').map((k) => [k, null])));

  const onFilter = (patch: Partial<FilterState>) => {
    const changes: Record<string, string | null> = {};
    if (patch.genres) changes.genre = patch.genres.length ? patch.genres.join(',') : null;
    if ('year' in patch) Object.assign(changes, { yearFrom: num(patch.year?.from), yearTo: num(patch.year?.to) });
    if ('price' in patch) Object.assign(changes, { priceMin: num(patch.price?.from), priceMax: num(patch.price?.to) });
    if ('minRating' in patch) changes.minRating = num(patch.minRating);
    if ('bestseller' in patch) changes.bestseller = patch.bestseller ? 'true' : null;
    update(changes);
  };

  // When the result set changes (filters, search, scope, sort — not the page number), bring the
  // reader back to the first result if they had scrolled past it, so "top 1" is always in view.
  const filterKey = useMemo(() => {
    const p = new URLSearchParams(params);
    p.delete('page');
    p.sort();
    return p.toString();
  }, [params]);
  const lastFilterKey = useRef(filterKey);
  useEffect(() => {
    if (lastFilterKey.current === filterKey) return;
    lastFilterKey.current = filterKey;
    const el = gridTop.current;
    if (!el) return;
    const offset = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    if (el.getBoundingClientRect().top < offset) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  }, [filterKey]);

  const goToPage = (p: number) => {
    update({ page: p > 1 ? String(p) : null }, { resetPage: false });
    gridTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // A page past the end (e.g. an old link) → go to the last page that exists.
  const totalPages = books.data?.totalPages ?? 0;
  useEffect(() => {
    if (!books.isPlaceholderData && totalPages > 0 && page > totalPages) update({ page: String(totalPages) }, { resetPage: false });
  }, [page, totalPages, books.isPlaceholderData, update]);

  const data = books.data;
  const resultTotal = books.isPlaceholderData ? undefined : data?.total;
  const showSkeleton = books.isPending;
  const showError = books.isError && !data;
  const isEmpty = data && data.total === 0;

  const yearText = rangeLabel(year, String, YEAR_PRESETS);
  const priceText = rangeLabel(price, euro, PRICE_PRESETS);
  const fieldLabel = field === 'all' ? '' : `${SEARCH_FIELDS.find((f) => f.value === field)!.label}: `;
  const activeCount = selectedGenres.length + [yearText, priceText, minRating, bestseller || undefined].filter((v) => v !== null && v !== undefined).length;

  // Removable chips for everything that narrows the list.
  const chips: { key: string; label: string; remove: () => void }[] = [
    ...(q ? [{ key: 'q', label: `${fieldLabel}“${q}”`, remove: () => update({ q: null }) }] : []),
    ...selectedGenres.map((g) => ({ key: `g-${g}`, label: g, remove: () => setGenres(selectedGenres.filter((x) => x !== g)) })),
    ...(bestseller ? [{ key: 'best', label: 'Bestsellers', remove: () => update({ bestseller: null }) }] : []),
    ...(minRating !== undefined ? [{ key: 'rating', label: `★ ${minRating.toLocaleString('de-DE')} & up`, remove: () => update({ minRating: null }) }] : []),
    ...(yearText ? [{ key: 'year', label: `Published ${yearText}`, remove: () => update({ yearFrom: null, yearTo: null }) }] : []),
    ...(priceText ? [{ key: 'price', label: priceText, remove: () => update({ priceMin: null, priceMax: null }) }] : []),
  ];

  return (
    <div ref={pageRoot} className="max-w-wide w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg md:pt-section md:pb-section flex flex-col gap-gutter-md md:gap-gutter-lg">
      <div className="flex flex-col gap-gutter-xs md:border-b md:border-light-divider md:pb-gutter-md">
        <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface">{q ? `Results for “${q}”` : 'Find your next read'}</h1>
        <p className="font-body text-body-md text-light-on-surface-variant" aria-live="polite">
          {resultTotal !== undefined
            ? `${resultTotal} ${resultTotal === 1 ? 'result' : 'results'}`
            : showError ? 'Could not load results' : 'Loading results…'}
        </p>
      </div>

      {/* Top bar, pinned under the header while scrolling: search scope on the left; filters + sort on the right.
          Phones get one compact row (labels hidden, sort as an icon). */}
      <div
        ref={toolbar}
        // The background runs edge to edge (it covers the list while pinned), but the bottom rule stops at the
        // page margins like the line under the title: drawn by ::after, inset by the same gutter.
        className="sticky top-mobile-search md:top-header z-20 -mx-gutter-md px-gutter-md md:-mx-gutter-xl md:px-gutter-xl py-gutter-xs bg-light-surface flex items-center justify-between gap-gutter-sm after:absolute after:bottom-0 after:h-px after:bg-light-divider after:inset-x-gutter-md md:after:inset-x-gutter-xl"
      >
        <div role="radiogroup" aria-label="Search in" className="flex items-center gap-gutter-sm min-w-0">
          <span className="hidden sm:inline font-label text-label-md text-light-on-surface-variant">Search in</span>
          <div className="inline-flex p-1 rounded-full bg-light-surface-container-low border border-light-outline-variant">
            {SEARCH_FIELDS.map((f) => (
              <button
                key={f.value}
                type="button"
                role="radio"
                aria-checked={field === f.value}
                onClick={() => setField(f.value)}
                className={`min-h-9 px-3 sm:px-4 rounded-full font-label text-label-md ${focusRing} transition-colors duration-state-change ease-state-change ${
                  field === f.value ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface hover:text-light-primary'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-gutter-xs sm:gap-gutter-sm shrink-0">
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-controls="catalog-filters"
            onClick={() => setFiltersOpen((o) => !o)}
            className={`md:hidden inline-flex items-center gap-1.5 min-h-11 px-3 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-md hover:border-light-primary ${focusRing}`}
          >
            <Icon name="tune" className="text-[1.25rem]" />
            Filters{activeCount > 0 && ` (${activeCount})`}
          </button>
          {/* Wide screens: sort as buttons (Popular · Top rated · Newest · Price ↑↓). */}
          <div role="radiogroup" aria-label="Sort by" className="hidden xl:flex items-center gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant">Sort by</span>
            <div className="inline-flex p-1 rounded-full bg-light-surface-container-low border border-light-outline-variant">
              {SORT_BUTTONS.map((b) => {
                const on = b.values.includes(sort);
                const next = b.key === 'price' ? (sort === 'price_asc' ? 'price_desc' : 'price_asc') : b.values[0];
                const priceDir = b.key === 'price' && on ? (sort === 'price_asc' ? 'low to high' : 'high to low') : null;
                return (
                  <button
                    key={b.key}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={priceDir ? `Price: ${priceDir}` : b.key === 'price' ? 'Price: low to high' : b.label}
                    title={b.key === 'price' ? (on ? 'Click to reverse the price order' : 'Sort by price, low to high') : undefined}
                    onClick={() => setSort(next)}
                    className={`inline-flex items-center gap-1 min-h-9 px-4 rounded-full font-label text-label-md whitespace-nowrap ${focusRing} transition-colors duration-state-change ease-state-change ${
                      on ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface hover:text-light-primary'
                    }`}
                  >
                    {b.label}
                    {b.key === 'price' && <Icon name={sort === 'price_desc' ? 'arrow_downward' : sort === 'price_asc' ? 'arrow_upward' : 'swap_vert'} className="text-[1.125rem]" />}
                  </button>
                );
              })}
            </div>
          </div>
          {/* Phones: an icon button whose menu opens right under it. */}
          <div className="sm:hidden">
            <SortMenu value={sort} options={SORT_OPTIONS} onChange={setSort} isDefault={sort === DEFAULT_SORT} />
          </div>
          {/* Tablets / small laptops: one compact native picker with the same choices. */}
          <div className="hidden sm:flex xl:hidden relative items-center">
            <label htmlFor="catalog-sort" className="sr-only">
              Sort by
            </label>
            <select
              id="catalog-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as BookSort)}
              className={`appearance-none min-h-11 pl-4 pr-10 py-2 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-md cursor-pointer hover:border-light-primary ${focusRing}`}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  Sort: {o.label}
                </option>
              ))}
            </select>
            <Icon name="expand_more" className="absolute right-3 pointer-events-none text-light-on-surface-variant text-[1.25rem]" />
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-gutter-lg md:gap-gutter-xl items-start">
        <aside
          ref={filterCol}
          id="catalog-filters"
          aria-label="Filters"
          className={`${filtersOpen ? 'fixed inset-0 z-50 flex flex-col bg-light-surface' : 'hidden'} md:block md:static md:inset-auto md:z-auto md:bg-transparent md:w-56 shrink-0 md:sticky md:top-[calc(theme(spacing.header)+var(--toolbar-h,61px)+16px)] md:overflow-y-auto md:overscroll-contain md:pr-gutter-sm md:-mr-gutter-sm md:pl-1.5 md:-ml-1.5 thin-scrollbar`}
        >
          {/* Phones: full-screen sheet with its own scroll and a "show results" bar. */}
          <div className="md:hidden flex items-center justify-between px-gutter-md min-h-14 border-b border-light-divider">
            <span className="font-headline text-headline-md text-light-on-surface">Filters</span>
            <button type="button" onClick={() => setFiltersOpen(false)} aria-label="Close filters" className={`inline-flex items-center justify-center min-w-11 min-h-11 rounded-full hover:bg-light-surface-container-low ${focusRing}`}>
              <Icon name="close" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-gutter-md py-gutter-sm md:p-0 md:overflow-visible">
            <FilterPanel
              genres={genres.data?.items ?? []}
              counts={genres.data?.counts}
              value={{ genres: selectedGenres, year, price, minRating, bestseller }}
              onChange={onFilter}
              onClearAll={clearFilters}
            />
          </div>
          <div className="md:hidden flex items-center gap-gutter-sm px-gutter-md py-gutter-sm border-t border-light-divider bg-light-surface">
            {activeCount > 0 && (
              <button type="button" onClick={clearFilters} className={`min-h-11 px-3 rounded-full font-label text-label-md text-light-primary underline underline-offset-4 ${focusRing}`}>
                Clear all
              </button>
            )}
            <button
              type="button"
              onClick={() => setFiltersOpen(false)}
              className={`flex-1 min-h-11 px-6 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container ${focusRing}`}
            >
              {data ? `Show ${data.total} ${data.total === 1 ? 'book' : 'books'}` : 'Show books'}
            </button>
          </div>
        </aside>

        <div className="flex-1 min-w-0 w-full flex flex-col gap-gutter-md md:gap-gutter-lg">
          {!showError && (
            <div ref={gridTop} className="flex flex-col gap-gutter-sm scroll-mt-[calc(theme(spacing.mobile-search)+var(--toolbar-h,61px)+12px)] md:scroll-mt-[calc(theme(spacing.header)+var(--toolbar-h,61px)+12px)]">
              <div className="flex items-center justify-between gap-gutter-sm min-h-11">
                <p className="font-body text-body-md text-light-on-surface-variant tabular-nums" aria-live="polite">
                  {data ? (
                    <span className="font-bold text-light-on-surface">
                      {data.total === 0 ? 'No books' : `${data.items.length} of ${data.total} ${data.total === 1 ? 'book' : 'books'}`}
                    </span>
                  ) : (
                    'Loading books…'
                  )}
                </p>
                {!isEmpty && <PageSizePicker value={pageSize} onChange={setPageSize} />}
              </div>
              {chips.length > 0 && (
                <ul aria-label="Active filters" className="flex flex-wrap items-center gap-gutter-xs">
                  {chips.map((c) => (
                    <li key={c.key}>
                      <button type="button" onClick={c.remove} aria-label={`Remove filter ${c.label}`} className={pillCls}>
                        {c.label}
                        <Icon name="close" className="text-[1.125rem]" />
                      </button>
                    </li>
                  ))}
                  {chips.length > 1 && (
                    <li>
                      <button
                        type="button"
                        onClick={clearAll}
                        className={`inline-flex items-center min-h-9 px-2 rounded-sm font-label text-label-md text-light-primary underline underline-offset-4 ${focusRing}`}
                      >
                        Clear all
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </div>
          )}

          {showError ? (
            <CatalogError message={books.error?.message} onRetry={() => books.refetch()} retrying={books.isFetching} />
          ) : isEmpty ? (
            <CatalogEmpty
              q={q}
              genres={selectedGenres}
              narrowed={narrowed}
              counts={genres.data?.counts}
              onClearSearch={() => (q ? update({ q: null }) : clearAll())}
              onPickGenre={(g) => update({ ...Object.fromEntries(FILTER_KEYS.map((k) => [k, null])), genre: g })}
            />
          ) : (
            <section
              aria-label="Book catalog"
              aria-busy={showSkeleton || books.isFetching}
              className={`grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 3xl:grid-cols-5 gap-x-gutter-md md:gap-x-gutter-lg gap-y-gutter-lg md:gap-y-gutter-xl items-stretch transition-opacity duration-state-change ${
                books.isPlaceholderData ? 'opacity-60' : ''
              }`}
            >
              {showSkeleton
                ? Array.from({ length: 6 }, (_, i) => <BookCardSkeleton key={i} index={i} />)
                : data!.items.map((b) => (
                    <BookCard key={b.id} book={b} />
                  ))}
            </section>
          )}

          {books.isError && data && (
            <p role="alert" className="font-body text-body-md text-light-error text-center">
              Couldn't refresh the list. {books.error.message}{' '}
              <button type="button" className="underline underline-offset-4 font-bold" onClick={() => books.refetch()}>
                Retry
              </button>
            </p>
          )}

          {data && !isEmpty && <Pagination page={data.page} totalPages={data.totalPages} onChange={goToPage} />}
        </div>
      </div>
    </div>
  );
}
