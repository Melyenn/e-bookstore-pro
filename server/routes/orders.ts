import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth';
import { Order, toPublicOrder } from '../models/Order';
import { asyncHandler } from './asyncHandler';
import { priceOrder } from './checkout';

export const ordersRouter = Router();

/** "EB-" + 8 characters without look-alikes (no 0/O, 1/I/L). */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
function newReference() {
  const bytes = randomBytes(8);
  return `EB-${Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('')}`;
}

/**
 * POST /api/orders { items: [{ bookId, quantity }] } → records the order after the (demo) payment.
 * Priced from the database exactly like the quote; the client's prices are never trusted.
 */
ordersRouter.post(
  '/orders',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { amountCents, currency, lines } = await priceOrder(req.body);
    const order = await Order.create({ reference: newReference(), userId: req.user!.id, lines, amountCents, currency });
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
