import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';

const LENGTH = 6;

/**
 * Six single-digit boxes. Typing advances, Backspace goes back, arrow keys move,
 * and pasting a whole code fills every box.
 */
export function OtpInput({
  value,
  onChange,
  invalid,
  disabled,
  focusKey,
}: {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  /** Change it to move focus back to the first box (e.g. after a wrong code). */
  focusKey?: unknown;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => {
    if (focusKey !== undefined && !disabled) refs.current[0]?.focus();
  }, [focusKey, disabled]);
  const digits = Array.from({ length: LENGTH }, (_, i) => value[i] ?? '');

  const focus = (i: number) => refs.current[Math.max(0, Math.min(LENGTH - 1, i))]?.focus();

  function setAt(i: number, d: string) {
    const next = digits.slice();
    next[i] = d;
    onChange(next.join('').slice(0, LENGTH));
  }

  function handleChange(i: number, raw: string) {
    const only = raw.replace(/\D/g, '');
    if (!only) return setAt(i, '');
    if (only.length > 1) {
      // Autofill / fast typing: spread the digits from this box onward.
      const next = digits.slice();
      only.split('').forEach((d, k) => {
        if (i + k < LENGTH) next[i + k] = d;
      });
      onChange(next.join(''));
      focus(i + only.length);
      return;
    }
    setAt(i, only);
    focus(i + 1);
  }

  function handleKey(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      e.preventDefault();
      setAt(i - 1, '');
      focus(i - 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focus(i - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      focus(i + 1);
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, LENGTH);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    focus(pasted.length);
  }

  return (
    <div className="grid grid-cols-6 gap-1.5 sm:gap-gutter-sm">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={LENGTH}
          value={d}
          disabled={disabled}
          aria-label={`Digit ${i + 1}`}
          aria-invalid={invalid || undefined}
          autoFocus={i === 0}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKey(i, e)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          className={`w-full h-14 text-center rounded-md bg-light-surface font-mono text-headline-md text-light-on-surface focus-visible:outline-none focus-visible:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 disabled:opacity-60 ${
            invalid ? 'border-2 border-light-error' : 'border border-light-outline'
          }`}
        />
      ))}
    </div>
  );
}
