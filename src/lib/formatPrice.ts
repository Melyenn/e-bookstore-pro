const eur = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });

/** 1499 → "14,99 €" (German formatting; amounts are always integer cents). */
export function formatPrice(cents: number): string {
  // Intl inserts a non-breaking space before "€"; keep it so the price never wraps.
  return eur.format(cents / 100);
}
