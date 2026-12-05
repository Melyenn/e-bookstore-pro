import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { focusRing } from './ui';

/**
 * Horizontal scroller that shows it can be swiped: when its content overflows, the edges fade out
 * and ‹ › buttons appear (each hidden once that end is reached). When nothing overflows — e.g. the
 * same row laid out as a grid on desktop — it renders no fades or buttons.
 */
export function HScroll({
  children,
  label,
  className = '',
  scrollerClassName = '',
}: {
  children: ReactNode;
  /** Names the scroll buttons, e.g. "bestsellers" → "Scroll bestsellers right". */
  label: string;
  className?: string;
  scrollerClassName?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdges({ start: max > 1 && el.scrollLeft > 4, end: max > 1 && el.scrollLeft < max - 4 });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
    return () => {
      el.removeEventListener('scroll', measure);
      ro.disconnect();
    };
  }, [measure, children]);

  const scrollBy = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' });
  };

  const btnCls = `absolute top-[38%] -translate-y-1/2 z-10 inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest/95 text-light-on-surface border border-light-outline-variant shadow-md hover:border-light-primary ${focusRing} transition-opacity duration-state-change`;
  const fadeCls = 'pointer-events-none absolute inset-y-0 w-12 z-[5] from-light-surface to-transparent transition-opacity duration-state-change';

  return (
    <div className={`relative ${className}`}>
      <div ref={ref} className={scrollerClassName}>
        {children}
      </div>
      <div aria-hidden="true" className={`${fadeCls} left-0 bg-gradient-to-r ${edges.start ? 'opacity-100' : 'opacity-0'}`} />
      <div aria-hidden="true" className={`${fadeCls} right-0 bg-gradient-to-l ${edges.end ? 'opacity-100' : 'opacity-0'}`} />
      {edges.start && (
        <button type="button" onClick={() => scrollBy(-1)} aria-label={`Scroll ${label} left`} className={`${btnCls} left-2`}>
          <Icon name="chevron_left" />
        </button>
      )}
      {edges.end && (
        <button type="button" onClick={() => scrollBy(1)} aria-label={`Scroll ${label} right`} className={`${btnCls} right-2`}>
          <Icon name="chevron_right" />
        </button>
      )}
    </div>
  );
}
