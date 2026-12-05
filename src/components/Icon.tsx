/** Material Symbols Outlined glyph (decorative; pair with visible text or an aria-label on the control). */
export function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
      {name}
    </span>
  );
}
