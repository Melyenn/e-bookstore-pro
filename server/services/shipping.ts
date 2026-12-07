import { z } from 'zod';
import { DEFAULT_METHOD, METHOD_LABELS, RATES, SHIPPING_METHODS, type ShippingMethod } from '../constants/shipping';

/** Digits only, the way the reader types a number into a phone: "0901234567". */
const PHONE = /^[0-9]{8,15}$/;

/**
 * The address a parcel is sent to, frozen onto the order once it is placed. Deliberately three
 * fields: a name and an address, both free text, and a phone number of digits.
 */
export const addressSchema = z.object({
  fullName: z.string().trim().min(1, 'Please enter the name of the recipient.').max(80, 'Name must be at most 80 characters.'),
  phone: z
    .string()
    .trim()
    .min(1, 'Please enter a phone number.')
    .refine((v) => PHONE.test(v), 'A phone number is 8 to 15 digits, e.g. 0123456789.'),
  /** Free-form: the reader writes the address however their country writes one. */
  address: z.string().trim().min(1, 'Please enter an address.').max(200, 'Address must be at most 200 characters.'),
});

export type ShippingAddress = z.infer<typeof addressSchema>;

export const methodSchema = z.enum(SHIPPING_METHODS, { message: 'Please pick a delivery option.' }).default(DEFAULT_METHOD);

export interface ShippingQuote {
  method: ShippingMethod;
  /** "Standard delivery" / "Express delivery". */
  label: string;
  /** What this delivery costs for this order (0 when the free-delivery threshold is reached). */
  cents: number;
  /** The list price of the method, so the UI can show "2,99 € → Free". */
  fullCents: number;
  freeFromCents: number | null;
  freeApplied: boolean;
  etaDays: [number, number];
}

/** What one delivery method costs for an items subtotal, applying the free-delivery threshold. */
export function quoteShipping(itemsCents: number, method: ShippingMethod): ShippingQuote {
  const rate = RATES[method];
  const freeApplied = rate.freeFromCents !== null && itemsCents >= rate.freeFromCents;
  return {
    method,
    label: METHOD_LABELS[method],
    cents: freeApplied ? 0 : rate.cents,
    fullCents: rate.cents,
    freeFromCents: rate.freeFromCents,
    freeApplied,
    etaDays: rate.etaDays,
  };
}

/** Every method the reader can choose from for this order, so the UI never prices delivery itself. */
export function shippingOptions(itemsCents: number) {
  return SHIPPING_METHODS.map((method) => quoteShipping(itemsCents, method));
}
