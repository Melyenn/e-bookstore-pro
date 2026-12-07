import type { ShippingAddress, ShippingMethod } from '../../api/types';
import { local } from '../../lib/storage';

/** Mirrors the server's labels, for orders that store only the method. */
export const METHOD_LABELS: Record<ShippingMethod, string> = { standard: 'Standard delivery', express: 'Express delivery' };

/** Same rules as the server (`server/services/shipping.ts`); the server stays the authority. */
const PHONE = /^[0-9]{8,15}$/;

/** The phone field keeps digits only, so what the reader types is always sendable. */
export const digitsOnly = (v: string) => v.replace(/\D/g, '').slice(0, 15);

export type AddressField = keyof ShippingAddress;
export type AddressErrors = Partial<Record<AddressField, string>>;

export const emptyAddress = (): ShippingAddress => ({ fullName: '', phone: '', address: '' });

/** Trimmed copy, so what is validated is what gets sent. */
export const trimAddress = (a: ShippingAddress): ShippingAddress => ({
  fullName: a.fullName.trim(),
  phone: a.phone.trim(),
  address: a.address.trim(),
});

/** One message per invalid field; an empty object means the address can be sent. */
export function validateAddress(raw: ShippingAddress): AddressErrors {
  const a = trimAddress(raw);
  const errors: AddressErrors = {};
  if (!a.fullName) errors.fullName = 'Please enter the name of the recipient.';
  else if (a.fullName.length > 80) errors.fullName = 'Name must be at most 80 characters.';
  if (!a.phone) errors.phone = 'Please enter a phone number.';
  else if (!PHONE.test(a.phone)) errors.phone = 'A phone number is 8 to 15 digits, e.g. 0123456789.';
  if (!a.address) errors.address = 'Please enter an address.';
  else if (a.address.length > 200) errors.address = 'Address must be at most 200 characters.';
  return errors;
}

export const isAddressComplete = (a: ShippingAddress) => Object.keys(validateAddress(a)).length === 0;

/** One line for recaps: "Mary Nguyen · 0901234567 · 123 Nguyen Hue, Quan 1, TP. Ho Chi Minh". */
export const formatAddress = (a: ShippingAddress) =>
  [a.fullName, a.phone, a.address.replace(/\s*\n\s*/g, ', ')].filter(Boolean).join(' · ');

/** "in 2–4 working days" / "in 1 working day". */
export const formatEta = ([from, to]: [number, number]) =>
  from === to ? `in ${from} working ${from === 1 ? 'day' : 'days'}` : `in ${from}–${to} working days`;

/**
 * The reader's last delivery choice, per account, so a returning reader goes straight to payment —
 * kept only when they tick "Save this address for next time", and shown to them (with a way to
 * delete it) on their account page. It is their own address in their own browser, nothing secret,
 * and it never leaves the device except as part of an order they place.
 */
const key = (userId: string) => `shipping:${userId}`;

export interface SavedDelivery {
  /** Whether the reader wants their address kept for next time. */
  remember: boolean;
  /** Only present while `remember` is true and they have ordered at least once. */
  address?: ShippingAddress;
  method?: ShippingMethod;
}

/** Nothing stored yet: offer to remember, but there is nothing to prefill. */
const DEFAULT: SavedDelivery = { remember: true };

export const savedDelivery = {
  get(userId: string | undefined): SavedDelivery {
    if (!userId) return DEFAULT;
    const saved = local.get<SavedDelivery>(key(userId));
    if (!saved) return DEFAULT;
    // An address saved by an older version has different fields: then the reader fills it in again.
    const address = saved.address ? { ...emptyAddress(), ...saved.address } : undefined;
    return {
      remember: saved.remember !== false,
      address: address && isAddressComplete(address) ? address : undefined,
      method: saved.method === 'express' ? 'express' : 'standard',
    };
  },
  /** After a placed order, when the reader asked us to keep it. */
  save(userId: string | undefined, delivery: { address: ShippingAddress; method: ShippingMethod }) {
    if (userId) local.set(key(userId), { remember: true, ...delivery } satisfies SavedDelivery);
  },
  /** They unticked the box: drop the address but remember that choice. */
  forget(userId: string | undefined) {
    if (userId) local.set(key(userId), { remember: false } satisfies SavedDelivery);
  },
  /** Deleted from the account page: back to "nothing stored". */
  clear(userId: string | undefined) {
    if (userId) local.set(key(userId), null);
  },
};

/**
 * True when leaving the page would throw away what the reader typed: something is filled in, and it
 * is not already the address we remembered for them.
 */
export function isDirtyAddress(address: ShippingAddress, saved: ShippingAddress | null): boolean {
  const a = trimAddress(address);
  if (!a.fullName && !a.phone && !a.address) return false;
  if (!saved) return true;
  const s = trimAddress(saved);
  return a.fullName !== s.fullName || a.phone !== s.phone || a.address !== s.address;
}
