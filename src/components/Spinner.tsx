export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-gutter-md py-section text-light-on-surface-variant">
      <span className="w-8 h-8 rounded-full border-2 border-light-outline-variant border-t-light-primary animate-spin" aria-hidden="true" />
      <span className="font-body text-body-md">{label}</span>
    </div>
  );
}
