import { request } from './client';
import type { CheckoutQuote, ShippingMethod } from './types';

/** Only ids, quantities and the delivery choice are sent: the server looks up prices itself. */
export const fetchCheckoutQuote = (items: { bookId: number; quantity: number }[], shippingMethod: ShippingMethod) =>
  request<CheckoutQuote>('/checkout/quote', { method: 'POST', body: { items, shippingMethod } });
