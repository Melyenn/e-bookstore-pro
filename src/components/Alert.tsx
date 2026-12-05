import type { ReactNode } from 'react';
import { Icon } from './Icon';

/** Inline error banner: muted error container with a darker left border (design). */
export function Alert({ children, id, className = '' }: { children: ReactNode; id?: string; className?: string }) {
  return (
    <div
      id={id}
      role="alert"
      className={`rounded-md bg-light-error-container border-l-4 border-light-error px-gutter-md py-gutter-sm flex items-start gap-2 text-light-on-error-container animate-surface-in ${className}`}
    >
      <Icon name="error" className="shrink-0 mt-0.5" />
      <div className="font-body text-body-md">{children}</div>
    </div>
  );
}
