import { Router } from 'express';
import { z } from 'zod';
import type { ShippingMethod } from '../constants/shipping';
import { AppError } from '../errors';
import { Book } from '../models/Book';
import { requireAuth } from '../middleware/requireAuth';
import { addressSchema, methodSchema, quoteShipping, shippingOptions, type ShippingQuote } from '../services/shipping';
import { asyncHandler } from './asyncHandler';

export const checkoutRouter = Router();

const itemsBody = z.object({
  items: z
    .array(
      z.object({
        bookId: z.number().int().positive(),
        quantity: z.number().int().min(1, 'Quantity must be between 1 and 10.').max(10, 'Quantity must be between 1 and 10.'),
      }),
    )
    .max(20, 'A cart can have at most 20 different books.'),
});

/** The delivery choice, optional: the page opens on the default method. */
const quoteBody = z.object({ shippingMethod: methodSchema });

/** Placing an order needs an address to send the parcel to. */
export const orderBody = z.object({ shippingMethod: methodSchema, address: addressSchema });

export interface PricedLine {
  bookId: number;
  title: string;
  author: string;
  category: string;
  coverImage: string | null;
  unitPriceCents: number;
  quantity: number;
}

export interface OrderTotals {
  /** The books, at the prices in the database. */
  itemsCents: number;
  shipping: ShippingQuote;
  /** What the reader pays: books + delivery. */
  amountCents: number;
  currency: 'EUR';
}

/**
 * Validates `{ items: [{ bookId, quantity }] }` and prices it from the database (anything else the
 * client sends is ignored). Shared by the quote and by placing the order, so both charge the same.
 */
export async function priceItems(raw: unknown): Promise<{ itemsCents: number; lines: PricedLine[] }> {
  const parsed = itemsBody.safeParse(raw);
  if (parsed.success && parsed.data.items.length === 0) {
    throw new AppError(400, 'CART_EMPTY', 'Your cart is empty.');
  }
  const { items } = parsed.success ? parsed.data : itemsBody.parse(raw);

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
    return { bookId: id, title: b.title, author: b.author, category: b.category, coverImage: b.coverImage ?? null, unitPriceCents: b.priceCents, quantity: quantities.get(id)! };
  });
  const itemsCents = lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return { itemsCents, lines };
}

/** Books + delivery for one method. */
export function orderTotals(itemsCents: number, method: ShippingMethod): OrderTotals {
  const shipping = quoteShipping(itemsCents, method);
  return { itemsCents, shipping, amountCents: itemsCents + shipping.cents, currency: 'EUR' };
}

/**
 * POST /api/checkout/quote { items, shippingMethod? } → the order the reader is about to pay for,
 * priced here from the database: book lines, delivery and every delivery option, so the page never
 * prices delivery itself.
 * Payment itself is simulated on the client.
 */
checkoutRouter.post(
  '/checkout/quote',
  requireAuth,
  asyncHandler(async (req, res) => {
    // Cart problems first (an unavailable book matters more than a half-filled address form).
    const { itemsCents, lines } = await priceItems(req.body);
    const { shippingMethod } = quoteBody.parse(req.body);
    res.json({ lines, ...orderTotals(itemsCents, shippingMethod), shippingOptions: shippingOptions(itemsCents) });
  }),
);
