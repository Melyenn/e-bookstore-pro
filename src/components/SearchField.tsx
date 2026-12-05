import { forwardRef } from 'react';
import { Icon } from './Icon';

/** searchbar-standard from the design: pill input with a leading search glyph. */
export const SearchField = forwardRef<
  HTMLInputElement,
  { id: string; value: string; onChange: (v: string) => void; onSubmit: () => void; className?: string; inputClassName?: string }
>(function SearchField({ id, value, onChange, onSubmit, className = '', inputClassName = 'min-h-control' }, ref) {
  return (
    <form
      role="search"
      className={`relative flex items-center w-full ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <Icon name="search" className="text-light-outline absolute left-4 pointer-events-none" />
      <label htmlFor={id} className="sr-only">
        Search by title or author
      </label>
      <input
        ref={ref}
        id={id}
        type="search"
        value={value}
        maxLength={100}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search by title or author"
        className={`w-full rounded-full bg-light-surface-container-low border border-light-outline-variant pl-11 pr-4 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus-visible:outline-none focus-visible:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 ${inputClassName}`}
      />
    </form>
  );
});
