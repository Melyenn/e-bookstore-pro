import type { PaymentIntentLine } from '../../api/types';
import { session } from '../../lib/storage';

/** What the success screen shows; kept for this tab only. */
export interface LastOrder {
  amountCents: number;
  lines: PaymentIntentLine[];
  paymentIntentId?: string;
}

const KEY = 'lastOrder';
export const lastOrder = {
  get: () => session.get<LastOrder>(KEY),
  set: (o: LastOrder) => session.set(KEY, o),
};
