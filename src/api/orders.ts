import { request } from './client';
import type { Order } from './types';

/** Records the order after the (demo) payment. Only ids and quantities are sent: the server prices it. */
export const placeOrder = (items: { bookId: number; quantity: number }[]) =>
  request<{ order: Order }>('/orders', { method: 'POST', body: { items } });

/** The logged-in reader's orders, newest first. */
export const fetchOrders = () => request<{ items: Order[] }>('/orders');
