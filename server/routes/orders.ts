import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth';
import { Order, toPublicOrder } from '../models/Order';
import { asyncHandler } from './asyncHandler';
import { orderBody, orderTotals, priceItems } from './checkout';

export const ordersRouter = Router();

/** "EB-" + 8 characters without look-alikes (no 0/O, 1/I/L). */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
function newReference() {
  const bytes = randomBytes(8);
  return `EB-${Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('')}`;
}

/**
 * POST /api/orders { items, shippingMethod, address } → records the order after the (demo) payment.
 * Priced from the database exactly like the quote; the client's prices are never trusted. The
 * address and the delivery charge are frozen onto the order, because a later price or rate change
 * must not rewrite what the reader agreed to pay.
 */
ordersRouter.post(
  '/orders',
  requireAuth,
  asyncHandler(async (req, res) => {
    // Cart problems first, then the delivery details.
    const { itemsCents, lines } = await priceItems(req.body);
    const { shippingMethod, address } = orderBody.parse(req.body);
    const totals = orderTotals(itemsCents, shippingMethod);
    const order = await Order.create({
      reference: newReference(),
      userId: req.user!.id,
      lines,
      itemsCents: totals.itemsCents,
      shippingMethod,
      shippingCents: totals.shipping.cents,
      shippingAddress: address,
      amountCents: totals.amountCents,
      currency: totals.currency,
    });
    res.status(201).json({ order: toPublicOrder(order.toObject()) });
  }),
);

/** GET /api/orders → the logged-in reader's orders, newest first (last 100). */
ordersRouter.get(
  '/orders',
  requireAuth,
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ userId: req.user!.id }).sort({ createdAt: -1 }).limit(100).lean();
    res.set('Cache-Control', 'private, no-store');
    res.json({ items: orders.map(toPublicOrder) });
  }),
);
