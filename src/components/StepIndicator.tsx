const STEPS = ['Cart', 'Delivery', 'Payment', 'Done'] as const;

export function StepIndicator({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <nav aria-label="Checkout progress">
      <ol className="flex items-center gap-gutter-sm font-label text-label-md text-light-on-surface-variant">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const active = n === current;
          return (
            <li key={label} className="flex items-center gap-gutter-sm">
              {i > 0 && <span aria-hidden="true">—</span>}
              <span className={active ? 'text-light-primary font-bold' : undefined} aria-current={active ? 'step' : undefined}>
                {n} {label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
