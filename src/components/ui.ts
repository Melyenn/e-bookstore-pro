/**
 * Class recipes lifted from the approved design so every screen uses identical controls.
 * (Kept as strings rather than wrapper components where the element type varies: button / Link / a.)
 */
export const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2';

const transition = 'transition-colors duration-state-change ease-state-change';

export const btn = {
  /** button-primary: forest-green pill. */
  primary: `inline-flex items-center justify-center gap-2 min-h-control px-6 py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:bg-light-surface-container disabled:text-light-on-surface-variant disabled:cursor-not-allowed ${focusRing} ${transition}`,
  /** Quiet pill on paper (chips, pagination, add to cart). */
  secondary: `inline-flex items-center justify-center gap-2 min-h-11 px-4 py-2 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-md hover:border-light-primary ${focusRing} ${transition}`,
  /** Underlined text link in primary green. */
  link: `inline-flex items-center gap-1.5 min-h-11 rounded-sm font-label text-label-md text-light-primary underline underline-offset-4 hover:text-light-primary-container ${focusRing} ${transition}`,
};

export const card = 'rounded-xl bg-light-surface-container-lowest border border-light-outline-variant shadow-sm';

export const input = `w-full min-h-control rounded-md bg-light-surface border border-light-outline px-3.5 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus-visible:outline-none focus-visible:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2`;
// `input` already sets a border colour, so the error colour has to win over it (same specificity).
export const inputInvalid = 'border-2 !border-light-error';
