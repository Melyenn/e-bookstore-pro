import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from './Icon';

/**
 * A button that opens a pick-one menu right under it (right-aligned). Used instead of a native
 * <select> wherever the popup's position matters: the OS places a <select> popup wherever it likes.
 * Closes on a choice, Escape or a tap outside; arrow keys / Home / End move between options.
 */
export function ChoiceMenu<T extends string | number>({
  value,
  options,
  onChange,
  heading,
  showHeading = true,
  triggerLabel,
  triggerClassName,
  children,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  /** The menu's accessible name, also shown as its title unless `showHeading` is false. */
  heading: string;
  showHeading?: boolean;
  /** Accessible name of the button, e.g. "Sort by: Popular". */
  triggerLabel: string;
  triggerClassName: string;
  /** Button content; receives whether the menu is open. */
  children: (open: boolean) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => {
      e.preventDefault();
      items[(n + items.length) % items.length]?.focus();
    };
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(items.length - 1);
    else if (e.key === 'Tab') setOpen(false);
  };

  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={triggerLabel}
        onClick={() => setOpen((o) => !o)}
        className={triggerClassName}
      >
        {children(open)}
      </button>
      {open && (
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label={heading}
          onKeyDown={onMenuKey}
          className="absolute right-0 top-full mt-2 z-40 w-max min-w-full py-1 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-lg"
        >
          {/* Menu heading: larger than the options (same style as the filter group titles). */}
          {showHeading && (
            <p aria-hidden="true" className="px-4 pt-2 pb-2 mb-1 border-b border-light-outline-variant font-headline text-headline-sm text-light-on-surface">
              {heading}
            </p>
          )}
          {options.map((o) => {
            const on = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                role="menuitemradio"
                aria-checked={on}
                tabIndex={-1}
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                  button.current?.focus();
                }}
                className={`w-full flex items-center justify-between gap-gutter-md min-h-11 px-4 text-left font-body text-body-md hover:bg-light-surface-container-low focus-visible:bg-light-surface-container-low focus-visible:outline-none ${
                  on ? 'text-light-primary font-bold' : 'text-light-on-surface'
                }`}
              >
                {o.label}
                {on && <Icon name="check" className="text-[1.25rem]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
