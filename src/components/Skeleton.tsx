const WIDTHS = [
  ['w-4/5', 'w-3/5'],
  ['w-3/4', 'w-1/2'],
  ['w-5/6', 'w-2/3'],
  ['w-2/3', 'w-3/5'],
];

/** Book card placeholder matching the loading-state design. */
export function BookCardSkeleton({ index = 0 }: { index?: number }) {
  const [a, b] = WIDTHS[index % WIDTHS.length];
  return (
    <div className="flex flex-col gap-gutter-md animate-pulse" aria-hidden="true">
      <div className="aspect-[2/3] rounded-md bg-light-surface-container border border-light-outline-variant" />
      <div className="flex flex-col gap-2">
        <div className={`h-5 ${a} rounded-sm bg-light-surface-container`} />
        <div className={`h-4 ${b} rounded-sm bg-light-surface-container-low`} />
        <div className="flex items-center justify-between pt-1">
          <div className="h-4 w-16 rounded-sm bg-light-surface-container-low" />
          <div className="h-5 w-14 rounded-sm bg-light-surface-container" />
        </div>
        <div className="h-11 w-full rounded-full bg-light-surface-container-low mt-1" />
      </div>
    </div>
  );
}

export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-sm bg-light-surface-container ${className}`} aria-hidden="true" />;
}
