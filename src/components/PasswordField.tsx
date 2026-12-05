import { useState } from 'react';
import { Icon } from './Icon';
import { input } from './ui';

export function PasswordField({
  id,
  value,
  onChange,
  autoComplete,
  hint,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: 'new-password' | 'current-password';
  hint?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-label text-label-md text-light-on-surface">
        Password
      </label>
      <div className="relative flex items-center">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          required
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={`${input} pr-12`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute right-1 inline-flex items-center justify-center min-w-control min-h-control rounded-md text-light-on-surface-variant hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
        >
          <Icon name={visible ? 'visibility_off' : 'visibility'} />
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="font-body text-body-md text-light-on-surface-variant">
          {hint}
        </p>
      )}
    </div>
  );
}
