import { Router } from 'express';
import { z } from 'zod';
import { getEnv } from '../env';
import { AppError } from '../errors';
import { Book } from '../models/Book';
import { requireAuth } from '../middleware/requireAuth';
import { createPaymentIntent } from '../services/stripe';
import { asyncHandler } from './asyncHandler';

export const checkoutRouter = Router();

const body = z.object({
  items: z
    .array(
      z.object({
        bookId: z.number().int().positive(),
        quantity: z.number().int().min(1, 'Quantity must be between 1 and 10.').max(10, 'Quantity must be between 1 and 10.'),
      }),
    )
    .max(20, 'A cart can have at most 20 different books.'),
});

/**
 * POST /api/checkout/payment-intent
 * The amount is computed here from database prices; anything else the client sends is ignored.
 */
checkoutRouter.post(
  '/checkout/payment-intent',
  requireAuth,
  asyncHandler(async (req, res) => {
    const parsed = body.safeParse(req.body);
    if (parsed.success && parsed.data.items.length === 0) {
      throw new AppError(400, 'CART_EMPTY', 'Your cart is empty.');
    }
    const { items } = parsed.success ? parsed.data : body.parse(req.body);

    // Merge duplicate lines so a quantity can't sneak past the per-line limit.
    const quantities = new Map<number, number>();
    for (const it of items) quantities.set(it.bookId, (quantities.get(it.bookId) ?? 0) + it.quantity);
    if ([...quantities.values()].some((q) => q > 10)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Quantity must be between 1 and 10.');
    }

    const ids = [...quantities.keys()];
    const books = await Book.find({ id: { $in: ids } }).lean();
    const missing = ids.filter((id) => !books.some((b) => b.id === id));
    if (missing.length) {
      throw new AppError(400, 'BOOK_NOT_FOUND', 'Some books in your cart are no longer available.', { bookIds: missing });
    }

    const lines = ids.map((id) => {
      const b = books.find((x) => x.id === id)!;
      return { bookId: id, title: b.title, author: b.author, category: b.category, unitPriceCents: b.priceCents, quantity: quantities.get(id)! };
    });
    const amountCents = lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
    const clientSecret = await createPaymentIntent(amountCents, req.user!.id);

    res.json({ clientSecret, amountCents, currency: 'EUR', lines, mode: getEnv().paymentMode });
  }),
);
