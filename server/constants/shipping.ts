/**
 * Delivery for a German bookshop that ships within Germany.
 *
 * Catalog prices are final: what the reader sees is what they pay, plus the delivery charge. No tax
 * is added or broken out anywhere in checkout.
 *
 * Book prices in Germany are fixed by law (Buchpreisbindung), which is why the shop rewards a larger
 * order with free delivery instead of a discount.
 */

export const SHIPPING_METHODS = ['standard', 'express'] as const;
export type ShippingMethod = (typeof SHIPPING_METHODS)[number];

export const DEFAULT_METHOD: ShippingMethod = 'standard';

export const DELIVERY_COUNTRY = 'Germany';

export interface ShippingRate {
  /** What the delivery costs, in cents. */
  cents: number;
  /** Items subtotal from which this method is free, or null if it never is. */
  freeFromCents: number | null;
  /** Working days, as [from, to]. */
  etaDays: [number, number];
}

export const RATES: Record<ShippingMethod, ShippingRate> = {
  standard: { cents: 299, freeFromCents: 2000, etaDays: [2, 4] },
  express: { cents: 599, freeFromCents: null, etaDays: [1, 2] },
};

export const METHOD_LABELS: Record<ShippingMethod, string> = {
  standard: 'Standard delivery',
  express: 'Express delivery',
};
