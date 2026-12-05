import { Router } from 'express';
import { z } from 'zod';
import { GENRES } from '../constants/genres';
import { Book, toPublicBook } from '../models/Book';
import { asyncHandler } from './asyncHandler';

export const booksRouter = Router();

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** GET /api/genres → the 20 genres in display order, plus a book count per genre for the genre tiles. */
booksRouter.get(
  '/genres',
  asyncHandler(async (_req, res) => {
    const rows = await Book.aggregate<{ _id: string; n: number }>([{ $group: { _id: '$category', n: { $sum: 1 } } }]);
    const counts = Object.fromEntries(GENRES.map((g) => [g, rows.find((r) => r._id === g)?.n ?? 0]));
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ items: GENRES, counts });
  }),
);

const listQuery = z.object({
  q: z.string().trim().max(100, 'Search must be at most 100 characters.').optional(),
  genre: z
    .string()
    .optional()
    .refine((g) => !g || (GENRES as readonly string[]).includes(g), 'Unknown genre.'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(12),
  // Extension used by the Home page ("Staff picks"): comma-separated book ids, max 24.
  ids: z
    .string()
    .regex(/^\d+(,\d+){0,23}$/, 'ids must be a comma-separated list of book ids.')
    .transform((v) => v.split(',').map(Number))
    .optional(),
});

/** GET /api/books?q=&genre=&page=&limit= — case-insensitive partial match on title or author. */
booksRouter.get(
  '/books',
  asyncHandler(async (req, res) => {
    const { q, genre, page, limit, ids } = listQuery.parse(req.query);
    const filter: Record<string, unknown> = {};
    if (ids) filter.id = { $in: ids };
    if (genre) filter.category = genre;
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ title: rx }, { author: rx }];
    }
    const [items, total] = await Promise.all([
      Book.find(filter)
        .collation({ locale: 'en', strength: 1 })
        .sort({ title: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Book.countDocuments(filter),
    ]);
    res.json({ items: items.map(toPublicBook), page, limit, total, totalPages: Math.ceil(total / limit) });
  }),
);
