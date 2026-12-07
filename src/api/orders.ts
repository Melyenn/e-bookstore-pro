import { request } from './client';
import type { Order, ShippingAddress, ShippingMethod } from './types';

/** Records the order after the (demo) payment. Only ids and quantities are sent: the server prices it. */
export const placeOrder = (
  items: { bookId: number; quantity: number }[],
  delivery: { shippingMethod: ShippingMethod; address: ShippingAddress },
) => request<{ order: Order }>('/orders', { method: 'POST', body: { items, ...delivery } });

/** The logged-in reader's orders, newest first. */
export const fetchOrders = () => request<{ items: Order[] }>('/orders');
