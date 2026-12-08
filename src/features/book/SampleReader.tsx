import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { BookDetail } from '../../api/types';
import { Icon } from '../../components/Icon';
import { BookCover } from '../../components/BookCover';
import { focusRing } from '../../components/ui';
import { formatPrice } from '../../lib/formatPrice';
import { local } from '../../lib/storage';
import { BuyActions } from '../cart/BuyActions';
import { useBuyNow } from '../cart/useAddToCart';
import { loadViewerApi, type GoogleBooksViewer } from './googleBooksViewer';

/**
 * Kindle-style sample reader: our own chrome (title bar, page turns, reading themes, page size,
 * full screen, progress) around the publisher's preview pages, which Google Books' viewer renders
 * into the page area. Google's own toolbar and link bar are hidden (index.css, `.sample-viewer`);
 * the footer credits Google Books.
 *
 * Like other bookstores' "Read a sample", only the opening pages are shown: after
 * SAMPLE_PAGE_LIMIT pages — or sooner, where the publisher's preview stops — the reader shows an
 * "end of sample" page that asks the reader to buy the book to keep reading.
 */

type Theme = 'light' | 'sepia' | 'dark';

const THEMES: Record<Theme, { label: string; bg: string; fg: string; muted: string; line: string; filter: string }> = {
  light: { label: 'White', bg: '#FFFFFF', fg: '#1F1F1F', muted: '#5F5F5F', line: '#E3E3E3', filter: 'none' },
  sepia: { label: 'Sepia', bg: '#F4ECD8', fg: '#4B3A2A', muted: '#7A6650', line: '#E2D5B9', filter: 'sepia(0.35) contrast(0.96)' },
  dark: { label: 'Black', bg: '#121212', fg: '#E8E8E8', muted: '#A0A0A0', line: '#2E2E2E', filter: 'invert(0.9) hue-rotate(180deg)' },
};
/**
 * Page size: 0 = a whole page fits the screen height; each step scales the page up by this much,
 * up to the width of the page area (pages never get wider than the screen, so nothing is cut off:
 * a larger page scrolls up and down). Google's own zoom isn't used: it clips the page at the
 * viewer's edges.
 */
const ZOOM_STEPS = [1, 1.25, 1.5, 1.8];
const MAX_ZOOM = ZOOM_STEPS.length - 1;
/**
 * Roughly a printed page's width ÷ height. Google's viewer fits pages to its own width when it
 * lays out, so the viewer is made this shape to show one whole page at a time.
 */
const PAGE_SHAPE = 0.64;

/** How many pages from the start of the book a sample shows at most. */
const SAMPLE_PAGE_LIMIT = 12;
/** Google's notice in a page slot it won't show ("…unavailable for viewing or … viewing limit…"). */
const UNAVAILABLE_TEXT = /unavailable for viewing|viewing limit/i;

const PREFS_KEY = 'sampleReader.prefs';
interface Prefs {
  theme: Theme;
  zoom: number;
}
const loadPrefs = (): Prefs => {
  const p = local.get<Partial<Prefs>>(PREFS_KEY);
  return {
    theme: p?.theme && p.theme in THEMES ? p.theme : 'light',
    zoom: Number.isInteger(p?.zoom) && p!.zoom! >= 0 && p!.zoom! <= MAX_ZOOM ? p!.zoom! : 0,
  };
};

type Status = 'loading' | 'ready' | 'unavailable' | 'error';


const roundBtn = `inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-[color:var(--reader-line)] ${focusRing}`;

export function SampleReader({
  book,
  onClose,
  active,
}: {
  book: BookDetail;
  onClose: () => void;
  /** The reader is on screen. While it is parked off-screen it must ignore the keyboard. */
  active: boolean;
}) {
  const area = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<GoogleBooksViewer | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [attempt, setAttempt] = useState(0);
  const [prefs, setPrefs] = useState(loadPrefs);
  const [menuOpen, setMenuOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  /** Current page (1 = first page of the book), or null before the pages are laid out. */
  const [page, setPage] = useState<number | null>(null);
  /** Last page of the sample: the limit, or the page before the first one the preview won't show. */
  const [sampleEnd, setSampleEnd] = useState(SAMPLE_PAGE_LIMIT);
  /** The "end of sample" page is showing. */
  const [ended, setEnded] = useState(false);
  /** A page was just turned to and is being checked: it stays covered until it's known to be readable. */
  const [checking, setChecking] = useState(false);
  const pageRef = useRef(1);
  const sampleEndRef = useRef(SAMPLE_PAGE_LIMIT);
  const checkTimer = useRef<ReturnType<typeof setTimeout>>();
  const buyNow = useBuyNow();
  const theme = THEMES[prefs.theme];
  const isbnKey = book.previewIsbns.join(',');

  useEffect(() => local.set(PREFS_KEY, prefs), [prefs]);

  /** Height of the pages that show, in the viewer's own (unzoomed) pixels; the viewer is a page taller. */
  const viewHeight = useRef(0);
  /** Largest page size step that still makes pages larger in this page area (the rest would be clamped). */
  const [zoomMax, setZoomMax] = useState(MAX_ZOOM);
  /** Page size in effect: the chosen one, as far as the page area allows. */
  const zoom = Math.min(prefs.zoom, zoomMax);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const prefsZoomRef = useRef(prefs.zoom);
  prefsZoomRef.current = prefs.zoom;
  /**
   * Sizes the viewer for page size `step`. Google fits pages to the viewer's width (when it lays
   * out), so the viewer is always page-shaped: one whole page in view. Larger sizes scale the whole
   * viewer up with CSS zoom, never past the page area's width, and make it that much shorter so,
   * scaled, it still fills the page area's height (the page then scrolls up and down).
   */
  const fitWidth = useCallback((step: number) => {
    const box = area.current;
    const el = host.current;
    if (!box || !el) return;
    const fit = Math.min(box.clientWidth, Math.round(box.clientHeight * PAGE_SHAPE));
    const scale = Math.min(ZOOM_STEPS[step], box.clientWidth / fit);
    el.style.width = `${fit}px`;
    // Rounded down: scaled up, a fraction of a pixel too tall would show past the page area.
    viewHeight.current = Math.floor(box.clientHeight / scale);
    // One page taller than what shows (the page area clips the rest): Google loads the pages in its
    // view, so the next page is loaded while this one is read, and a page turn shows it at once.
    el.style.height = `${viewHeight.current + Math.ceil(fit / PAGE_SHAPE)}px`;
    el.style.zoom = String(scale);
    let max = 0;
    while (max < MAX_ZOOM && fit * ZOOM_STEPS[max] < box.clientWidth) max++;
    setZoomMax(max);
  }, []);

  /** Height of one page slot in the viewer's scroller, or 0 before pages exist. */
  const slotHeight = () => (host.current?.querySelector('.pageImageDisplay')?.parentElement as HTMLElement | null)?.offsetHeight ?? 0;
  const scroller = () => host.current?.querySelector<HTMLElement>('.overflow-scrolling') ?? null;

  /**
   * Shows the "end of sample" page, leaving the viewer on `lastPage` behind it. `final` = the
   * preview really stops there (Google's notice), so the sample is that long from now on; a page
   * that just never drew (slow network) only ends it for now, and the reader can try again.
   */
  const endSample = useCallback((lastPage: number, final = true) => {
    const sc = scroller();
    const slot = slotHeight();
    const last = Math.max(1, Math.min(sampleEndRef.current, lastPage));
    if (final) {
      sampleEndRef.current = last;
      setSampleEnd(last);
    }
    pageRef.current = last;
    setPage(last);
    if (sc && slot) sc.scrollTop = (last - 1) * slot;
    setEnded(true);
  }, []);

  /**
   * Is the page in view a readable page (its scan has loaded), Google's "unavailable" notice, or
   * nothing yet (still loading)?
   */
  const pageInView = (): 'page' | 'unavailable' | 'missing' => {
    const sc = scroller();
    if (!sc || !host.current) return 'missing';
    const y = sc.getBoundingClientRect().top + 80; // a little below the top edge of the view
    for (const pd of host.current.querySelectorAll<HTMLElement>('.pageImageDisplay')) {
      const r = pd.getBoundingClientRect();
      if (r.top > y || r.bottom < y) continue;
      const slot = pd.parentElement;
      if (slot?.hasAttribute('data-unavailable') || UNAVAILABLE_TEXT.test(slot?.textContent ?? '')) return 'unavailable';
      // Google's notice has only small icons; a page scan is a large image.
      const scan = [...pd.querySelectorAll('img')].some((img) => img.complete && img.naturalHeight > 200);
      return scan ? 'page' : 'missing';
    }
    return 'missing';
  };

  /** Furthest page known to be readable. Samples differ in length and nothing says how long one is. */
  const readUpTo = useRef(1);
  /**
   * Pages the scrollbar covers: those read so far and the next (or up to the sample's end, once
   * known), never a guessed length, which would show far more to read than there is.
   */
  const knownPages = () => Math.min(sampleEndRef.current, readUpTo.current + 1);
  /** Our scrollbar beside the pages (Google's own would sit on the page): position and size in the sample. */
  const [bar, setBar] = useState<{ pos: number; size: number } | null>(null);
  const updateBar = useCallback(() => {
    const sc = scroller();
    const slot = slotHeight();
    const total = slot * knownPages();
    const view = viewHeight.current;
    if (!sc || !slot || !view || total <= view + 1) return setBar(null);
    const pos = Math.min(1, sc.scrollTop / (total - view));
    const size = view / total;
    // Unchanged (Google redraws often): keep the same state, so nothing re-renders.
    setBar((old) => (old && Math.abs(old.pos - pos) < 1e-3 && Math.abs(old.size - size) < 1e-3 ? old : { pos, size }));
  }, []);
  /** Scrolls the pages to `pos` (0–1) of the sample. */
  const scrollTo = useCallback((pos: number) => {
    const sc = scroller();
    const slot = slotHeight();
    if (!sc || !slot) return;
    sc.scrollTop = Math.max(0, Math.min(1, pos)) * (slot * knownPages() - viewHeight.current);
  }, []);
  useEffect(updateBar, [sampleEnd, updateBar]);

  /**
   * Checks the page in view. A readable page is shown; where the preview stops (Google's notice)
   * the "end of sample" page is shown at once instead, so the reader never sees the notice. A page
   * that still hasn't loaded after a few seconds ends the sample for now (they can go back and retry).
   */
  const checkPage = useCallback(() => {
    clearTimeout(checkTimer.current);
    let waited = 0;
    const check = () => {
      const state = pageRef.current <= 1 ? 'page' : pageInView(); // the first page always opens
      if (state === 'missing' && (waited += 300) < 4000) {
        checkTimer.current = setTimeout(check, 300);
        return;
      }
      setChecking(false);
      if (state !== 'page') endSample(pageRef.current - 1, state === 'unavailable');
      else if (pageRef.current > readUpTo.current) {
        readUpTo.current = pageRef.current;
        updateBar();
      }
    };
    checkTimer.current = setTimeout(check, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pageInView only reads refs
  }, [endSample, updateBar]);
  useEffect(
    () => () => {
      clearTimeout(checkTimer.current);
    },
    [],
  );


  const updateProgress = useCallback(() => {
    const sc = scroller();
    const slot = slotHeight();
    updateBar();
    if (!sc || !slot) return;
    const current = Math.floor(sc.scrollTop / slot + 0.5) + 1;
    // Scrolled (wheel, swipe) past the sample: hold at its last page and show the end page.
    if (current > sampleEndRef.current) {
      endSample(sampleEndRef.current);
      return;
    }
    pageRef.current = current;
    setPage(current);
    checkPage();
  }, [endSample, checkPage, updateBar]);

  // Load the sample.
  useEffect(() => {
    let live = true;
    let sc: HTMLElement | null = null;
    setStatus('loading');
    setPage(null);
    setEnded(false);
    setChecking(false);
    sampleEndRef.current = SAMPLE_PAGE_LIMIT;
    setSampleEnd(SAMPLE_PAGE_LIMIT);
    readUpTo.current = 1;
    loadViewerApi()
      .then((books) => {
        if (!live || !host.current) return;
        host.current.replaceChildren();
        fitWidth(zoomRef.current);
        const v = new books.DefaultViewer(host.current, { showLinkChrome: false });
        viewer.current = v;
        // The viewer tries each edition in turn and opens the first that has a sample.
        v.load(
          isbnKey.split(',').map((i) => `ISBN:${i}`),
          () => live && setStatus('unavailable'),
          () => {
            if (!live || !host.current) return;
            sc = scroller();
            sc?.addEventListener('scroll', updateProgress, { passive: true });
            setStatus('ready');
            requestAnimationFrame(updateProgress);
          },
        );
      })
      .catch(() => live && setStatus('error'));
    return () => {
      live = false;
      sc?.removeEventListener('scroll', updateProgress);
      viewer.current = null;
    };
  }, [isbnKey, attempt, updateProgress, fitWidth]);

  /** Lays the viewer out again for page size `step`, staying on the same page. */
  const relayout = useCallback(
    (step: number) => {
      const v = viewer.current;
      if (!v) return;
      const id = v.getPageId();
      fitWidth(step);
      v.resize();
      if (id) v.goToPageId(id);
      requestAnimationFrame(updateProgress);
    },
    [fitWidth, updateProgress],
  );

  // Page size changed.
  const laidOut = useRef(zoom);
  useEffect(() => {
    if (status !== 'ready' || laidOut.current === zoom) return;
    laidOut.current = zoom;
    relayout(zoom);
  }, [zoom, status, relayout]);

  // Window resized or full screen toggled: fit the page size to the new page area.
  useEffect(() => {
    const el = area.current;
    if (!el || status !== 'ready') return;
    laidOut.current = zoomRef.current;
    let last = `${el.clientWidth}x${el.clientHeight}`;
    const ro = new ResizeObserver(() => {
      const size = `${el.clientWidth}x${el.clientHeight}`;
      if (size === last) return;
      last = size;
      relayout(Math.min(prefsZoomRef.current, MAX_ZOOM));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [status, relayout]);

  // As Google lays out and draws pages: tag its "unavailable" page slots, so they are never shown
  // (index.css), and size the scrollbar to the pages as they are now. Google sizes its page slots
  // a moment after it reports the sample loaded, so a scrollbar measured then would be wrong until
  // the first scroll.
  useEffect(() => {
    const el = host.current;
    if (!el || status !== 'ready') return;
    let frame = 0;
    const update = () => {
      frame = 0;
      for (const pd of el.querySelectorAll('.pageImageDisplay')) {
        const slot = pd.parentElement;
        if (slot && !slot.hasAttribute('data-unavailable') && UNAVAILABLE_TEXT.test(slot.textContent ?? '')) slot.setAttribute('data-unavailable', '');
      }
      updateBar();
    };
    update();
    const mo = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(update);
    });
    mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
    return () => {
      mo.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [status, updateBar]);

  const turn = useCallback(
    (dir: 1 | -1) => {
      const v = viewer.current;
      if (status !== 'ready' || !v) return;
      if (ended) {
        // From the end page, back returns to the sample's last page (the viewer is already there).
        if (dir === -1) setEnded(false);
        return;
      }
      if (checking) return; // one page at a time: wait until the last turn is checked
      if (dir === 1) {
        if (pageRef.current >= sampleEndRef.current) setEnded(true);
        else {
          setChecking(true);
          v.nextPage();
          checkPage();
        }
      } else v.previousPage();
    },
    [status, ended, checking, checkPage],
  );

  // Full screen (the reader fills the window already; this hides the browser too).
  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  const toggleFullscreen = () => {
    // The reader's root, not the <dialog> around it: browsers refuse full screen for a dialog element.
    const root = area.current?.closest<HTMLElement>('[data-reader-root]');
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void root?.requestFullscreen?.().catch(() => {});
  };

  // Escape closes the settings panel first, wherever focus is; the native dialog would close the reader.
  useEffect(() => {
    const dlg = area.current?.closest('dialog');
    if (!dlg || !menuOpen) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      setMenuOpen(false);
    };
    dlg.addEventListener('cancel', onCancel);
    return () => dlg.removeEventListener('cancel', onCancel);
  }, [menuOpen]);

  // Keys work wherever focus is while the reader is open (it is a modal over the whole page), even
  // after the focused element disappears (e.g. the settings panel closing).
  const onKeyDown = (e: KeyboardEvent) => {
    if (!active) return; // parked off-screen: the book page owns the keyboard
    const target = e.target as HTMLElement;
    if (target.closest('input, textarea, [data-reader-settings]')) return;
    // Space presses a focused button or link (Buy now, Add to cart…) rather than turning the page.
    if (e.key === ' ' && target.closest('button, a')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) {
      e.preventDefault();
      turn(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) {
      e.preventDefault();
      turn(-1);
    }
  };
  const keyHandler = useRef(onKeyDown);
  keyHandler.current = onKeyDown;
  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandler.current(e);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);

  // Closing the settings panel returns focus to its button.
  const settingsButton = useRef<HTMLButtonElement>(null);
  const wasMenuOpen = useRef(false);
  useEffect(() => {
    if (wasMenuOpen.current && !menuOpen) settingsButton.current?.focus();
    wasMenuOpen.current = menuOpen;
  }, [menuOpen]);

  const vars = {
    '--reader-bg': theme.bg,
    '--reader-fg': theme.fg,
    '--reader-muted': theme.muted,
    '--reader-line': theme.line,
    '--page-filter': theme.filter,
  } as CSSProperties;
  // Exactly where the scrollbar is: out of the pages known so far and the next, never a guessed
  // sample length (most samples are shorter than the limit), and it moves as the pages scroll.
  const pct = ended ? 100 : Math.round((bar?.pos ?? 0) * 100);

  return (
    <div
      style={vars}
      tabIndex={-1}
      data-reader-root
      className="outline-none flex flex-col w-full h-full bg-[color:var(--reader-bg)] text-[color:var(--reader-fg)] transition-colors duration-state-change"
    >
      {/* Title bar */}
      <header className="relative z-20 flex items-center gap-gutter-xs sm:gap-gutter-sm h-11 px-gutter-xs sm:px-gutter-sm border-b border-[color:var(--reader-line)] shrink-0">
        <button type="button" aria-label="Back to the book page" onClick={onClose} className={roundBtn}>
          <Icon name="arrow_back" className="text-[1.25rem]" />
        </button>
        <button
          type="button"
          // Checkout replaces the book page; Back from checkout returns to this sample.
          onClick={() => buyNow(book)}
          className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap hover:bg-light-primary-container ${focusRing}`}
        >
          Buy<span className="hidden sm:inline"> · {formatPrice(book.priceCents)}</span>
        </button>
        <h2 id="reader-title" className="flex-1 min-w-0 text-center font-label text-label-md uppercase tracking-wide truncate">
          {book.title}
        </h2>
        <div className="flex items-center">
          <button
            ref={settingsButton}
            type="button"
            aria-label="Reading settings"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className={`${roundBtn} font-body text-[1rem] leading-none`}
          >
            <span aria-hidden="true">
              A<span className="text-[0.75rem]">a</span>
            </span>
          </button>
          <button type="button" aria-label={fullscreen ? 'Exit full screen' : 'Full screen'} onClick={toggleFullscreen} className={`${roundBtn} hidden sm:inline-flex`}>
            <Icon name={fullscreen ? 'fullscreen_exit' : 'fullscreen'} className="text-[1.25rem]" />
          </button>
        </div>

        {menuOpen && (
          <ReaderSettings
            prefs={prefs}
            zoom={zoom}
            zoomMax={zoomMax}
            onChange={(p) => setPrefs((old) => ({ ...old, ...p }))}
            onDismiss={() => setMenuOpen(false)}
          />
        )}
      </header>

      {/* Page area with Kindle-style page-turn buttons */}
      <div
        className="relative flex-1 min-h-0 flex items-stretch"
        // The wheel beside the page scrolls the pages too (over the page, Google's scroller does).
        onWheel={(e) => {
          const sc = scroller();
          if (!sc || ended || host.current?.contains(e.target as Node)) return;
          sc.scrollTop += e.deltaY / (parseFloat(host.current?.style.zoom ?? '') || 1);
        }}
      >
        {status === 'ready' && !ended && bar && <ReaderScrollbar pos={bar.pos} size={bar.size} onScroll={scrollTo} />}
        <PageTurn dir={-1} onTurn={turn} disabled={status !== 'ready' || (!ended && page === 1)} hideOnPhone={ended} />
        <div ref={area} className="relative flex-1 min-w-0 flex justify-center overflow-hidden">
          <div ref={host} className={`sample-viewer shrink-0 h-full ${status === 'ready' ? '' : 'invisible'}`} />
          {status !== 'ready' && <ReaderStatus status={status} book={book} onRetry={() => setAttempt((n) => n + 1)} />}
          {status === 'ready' && checking && !ended && (
            <div className="absolute inset-0 z-[4] flex items-center justify-center bg-[color:var(--reader-bg)]" aria-hidden="true">
              <span className="w-5 h-5 rounded-full border-2 border-[color:var(--reader-line)] border-t-light-primary animate-spin" />
            </div>
          )}
          {status === 'ready' && ended && <EndOfSample book={book} onBack={() => setEnded(false)} />}
        </div>
        <PageTurn dir={1} onTurn={turn} disabled={status !== 'ready' || ended || checking} hideOnPhone={ended} />
      </div>

      {/* Progress */}
      <footer className="shrink-0 px-gutter-md md:px-gutter-lg pt-gutter-xs pb-1.5 flex flex-col gap-1">
        <div
          role="progressbar"
          aria-label="Position in the sample"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="h-0.5 rounded-full bg-[color:var(--reader-line)] overflow-hidden"
        >
          <div className="h-full bg-light-primary transition-[width] duration-state-change" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex items-center justify-between gap-gutter-sm font-label text-[0.6875rem] leading-4 text-[color:var(--reader-muted)] tabular-nums">
          <span aria-live="polite" className="whitespace-nowrap">{ended ? 'End of free sample' : page ? `Free sample · page ${page}` : '\u00a0'}</span>
          <span className="text-right">
            <span className="hidden sm:inline">Sample pages provided by </span>Google Books
          </span>
        </div>
      </footer>
    </div>
  );
}

/**
 * Scrollbar at the reader's right edge, for the strip of sample pages: drag the thumb, or click the
 * track to jump there. Positions are 0–1 of the sample.
 */
function ReaderScrollbar({ pos, size, onScroll }: { pos: number; size: number; onScroll: (pos: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; pos: number } | null>(null);
  /** Track length the thumb can travel, in screen pixels. */
  const travel = () => (track.current?.clientHeight ?? 0) - (thumb.current?.offsetHeight ?? 0) || 1;

  return (
    <div
      ref={track}
      aria-hidden="true"
      onPointerDown={(e) => {
        if (e.target !== track.current || !track.current) return;
        const r = track.current.getBoundingClientRect();
        onScroll((e.clientY - r.top - (thumb.current?.offsetHeight ?? 0) / 2) / travel());
      }}
      className="group absolute right-0.5 sm:right-1 top-1 bottom-1 z-[6] w-2.5 flex flex-col items-center cursor-pointer"
    >
      <div style={{ flexGrow: pos }} className="pointer-events-none" />
      <div
        ref={thumb}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { y: e.clientY, pos };
        }}
        onPointerMove={(e) => drag.current && onScroll(drag.current.pos + (e.clientY - drag.current.y) / travel())}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        style={{ height: `${size * 100}%` }}
        className="shrink-0 min-h-6 w-1.5 group-hover:w-2 rounded-full bg-[color:var(--reader-muted)] opacity-60 group-hover:opacity-90 touch-none transition-[width,opacity] duration-state-change"
      />
      <div style={{ flexGrow: 1 - pos }} className="pointer-events-none" />
    </div>
  );
}

/** The page after the sample: buy the book to keep reading. */
function EndOfSample({ book, onBack }: { book: BookDetail; onBack: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <section aria-labelledby="end-of-sample-title" className="absolute inset-0 z-[5] overflow-y-auto flex bg-[color:var(--reader-bg)] p-gutter-md">
      <div className="m-auto w-full max-w-sm md:max-w-md flex flex-col items-center gap-gutter-md text-center rounded-xl bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant shadow-md px-gutter-lg py-gutter-xl md:px-gutter-xl">
        <div className="w-20 md:w-24 shrink-0">
          <BookCover book={book} decorative className="shadow-md" />
        </div>
        <div className="flex flex-col gap-gutter-sm">
          <p className="font-label text-label-sm uppercase tracking-wide text-light-on-surface-variant">End of free sample</p>
          <h3 id="end-of-sample-title" ref={heading} tabIndex={-1} className="font-headline text-headline-md md:text-headline-lg outline-none text-balance">
            Enjoying {book.title}?
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
            You’ve reached the end of this sample. Buy the eBook to keep reading.
          </p>
        </div>
        <span className="font-display text-total-lg text-light-primary tabular-nums">{formatPrice(book.priceCents)}</span>
        <div className="w-full">
          <BuyActions book={book} />
        </div>
        <button type="button" onClick={onBack} className={`inline-flex items-center justify-center gap-1 min-h-11 rounded-sm font-label text-label-md text-light-primary underline underline-offset-4 hover:text-light-primary-container ${focusRing}`}>
          <Icon name="chevron_left" className="text-[1.25rem]" />
          Back to the sample
        </button>
      </div>
    </section>
  );
}

function PageTurn({ dir, onTurn, disabled, hideOnPhone }: { dir: 1 | -1; onTurn: (dir: 1 | -1) => void; disabled: boolean; hideOnPhone: boolean }) {
  // Beside the page on wider screens; over the page edge on phones.
  return (
    <div
      className={`absolute sm:static inset-y-0 ${dir === 1 ? 'right-0' : 'left-0'} z-10 ${hideOnPhone ? 'hidden sm:flex' : 'flex'} items-center px-1 sm:px-gutter-sm md:px-gutter-md shrink-0 pointer-events-none sm:pointer-events-auto`}
    >
      <button
        type="button"
        onClick={() => onTurn(dir)}
        disabled={disabled}
        aria-label={dir === 1 ? 'Next page' : 'Previous page'}
        className={`pointer-events-auto inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[color:var(--reader-line)] bg-[color:var(--reader-bg)] shadow-sm sm:shadow-none text-[color:var(--reader-muted)] hover:text-[color:var(--reader-fg)] hover:border-[color:var(--reader-muted)] disabled:opacity-30 disabled:pointer-events-none ${focusRing}`}
      >
        <Icon name={dir === 1 ? 'chevron_right' : 'chevron_left'} className="text-[1.25rem]" />
      </button>
    </div>
  );
}

/**
 * Whatever the page area cannot show yet, with the book's own cover standing in for it: the reader
 * opens on the book, never on an empty frame, however slow the publisher's first page is.
 */
function ReaderStatus({ status, book, onRetry }: { status: Exclude<Status, 'ready'>; book: BookDetail; onRetry: () => void }) {
  return (
    <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-gutter-md p-gutter-lg text-center text-[color:var(--reader-muted)]">
      {status === 'loading' ? (
        <>
          {/*
           * The book, in the footprint the first page will take, so its arrival reads as the page
           * turning up rather than something breaking. It fades in only once the page is late:
           * a reader whose sample was built during their intent never sees it at all.
           */}
          <div className="animate-surface-in [animation-delay:400ms] [animation-fill-mode:both]">
            <BookCover book={book} size="anchor" />
          </div>
          <span className="w-6 h-6 rounded-full border-2 border-[color:var(--reader-line)] border-t-light-primary animate-spin" aria-hidden="true" />
          <span className="font-label text-label-md">Opening the sample…</span>
        </>
      ) : (
        <>
          <Icon name={status === 'error' ? 'cloud_off' : 'menu_book'} className="text-[1.75rem]" />
          <p className="font-body text-body-md text-[color:var(--reader-fg)] max-w-sm">
            {status === 'error'
              ? 'We couldn’t load the sample. Check your connection and try again.'
              : 'The publisher hasn’t made a free sample of this book available in your region yet.'}
          </p>
          {status === 'error' && (
            <button type="button" onClick={onRetry} className={`inline-flex items-center h-8 px-4 rounded-full border border-[color:var(--reader-line)] font-label text-label-sm ${focusRing}`}>
              Try again
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** The "Aa" panel: reading theme and page size. */
function ReaderSettings({
  prefs,
  zoom: z,
  zoomMax,
  onChange,
  onDismiss,
}: {
  prefs: Prefs;
  /** Page size in effect. */
  zoom: number;
  /** Largest page size this screen allows. */
  zoomMax: number;
  onChange: (p: Partial<Prefs>) => void;
  onDismiss: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;
  // On open only: focus the chosen theme, and close on a tap outside the panel (and its button).
  useEffect(() => {
    panel.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const onDown = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest('button[aria-label="Reading settings"]')) dismiss.current();
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);

  return (
    <div
      ref={panel}
      role="dialog"
      data-reader-settings
      aria-label="Reading settings"
      onKeyDown={(e) => e.key === 'Escape' && (e.preventDefault(), e.stopPropagation(), onDismiss())}
      className="absolute right-gutter-sm top-full mt-1 z-10 w-56 p-gutter-sm rounded-lg border border-[color:var(--reader-line)] bg-[color:var(--reader-bg)] shadow-lg flex flex-col gap-gutter-sm"
    >
      <div className="flex flex-col gap-gutter-xs">
        <span className="font-label text-[0.6875rem] leading-4 uppercase text-[color:var(--reader-muted)]">Theme</span>
        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-gutter-xs">
          {(Object.keys(THEMES) as Theme[]).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={prefs.theme === t}
              onClick={() => onChange({ theme: t })}
              style={{ background: THEMES[t].bg, color: THEMES[t].fg }}
              className={`h-8 rounded-md border font-label text-label-sm ${prefs.theme === t ? 'border-light-primary ring-2 ring-light-primary' : 'border-[color:var(--reader-line)]'} ${focusRing}`}
            >
              {THEMES[t].label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-gutter-xs">
        <span className="font-label text-[0.6875rem] leading-4 uppercase text-[color:var(--reader-muted)]">Page size</span>
        <div className="flex items-center justify-between gap-gutter-sm">
          <button
            type="button"
            aria-label="Smaller pages"
            disabled={z <= 0}
            onClick={() => onChange({ zoom: z - 1 })}
            className={`w-8 h-8 rounded-full border border-[color:var(--reader-line)] font-body text-[0.75rem] disabled:opacity-30 ${focusRing}`}
          >
            A
          </button>
          <span className="flex gap-1.5" role="img" aria-label={z === 0 ? 'Fit to screen' : `${z} step${z === 1 ? '' : 's'} larger`}>
            {Array.from({ length: zoomMax + 1 }, (_, i) => (
              <span key={i} className={`w-1.5 h-1.5 rounded-full ${i <= z ? 'bg-light-primary' : 'bg-[color:var(--reader-line)]'}`} />
            ))}
          </span>
          <button
            type="button"
            aria-label="Larger pages"
            disabled={z >= zoomMax}
            onClick={() => onChange({ zoom: z + 1 })}
            className={`w-8 h-8 rounded-full border border-[color:var(--reader-line)] font-body text-[1.125rem] disabled:opacity-30 ${focusRing}`}
          >
            A
          </button>
        </div>
      </div>
    </div>
  );
}
