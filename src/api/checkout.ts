import { request } from './client';
import type { PaymentIntentResponse } from './types';

/** Only ids and quantities are sent: the server looks up prices itself. */
export const createPaymentIntent = (items: { bookId: number; quantity: number }[]) =>
  request<PaymentIntentResponse>('/checkout/payment-intent', { method: 'POST', body: { items } });
