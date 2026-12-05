import { request } from './client';
import type { CheckoutQuote } from './types';

/** Only ids and quantities are sent: the server looks up prices itself. */
export const fetchCheckoutQuote = (items: { bookId: number; quantity: number }[]) =>
  request<CheckoutQuote>('/checkout/quote', { method: 'POST', body: { items } });
