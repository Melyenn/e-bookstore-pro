import type { Order } from '../../api/types';
import { session } from '../../lib/storage';

/** The order the success screen shows, exactly as the server recorded it; kept for this tab only. */
export type LastOrder = Order;

const KEY = 'lastOrder';
export const lastOrder = {
  get: () => session.get<LastOrder>(KEY),
  set: (o: LastOrder) => session.set(KEY, o),
};
