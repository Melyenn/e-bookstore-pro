import { Router } from 'express';
import { z } from 'zod';
import { GENRES } from '../constants/genres';
import { AppError } from '../errors';
import { requireAuth, readUser } from '../middleware/requireAuth';
import { Book, toPublicBook, toPublicBookDetail } from '../models/Book';
import { Rating } from '../models/Rating';
import { recomputeBookRating } from '../services/ratings';
import { asyncHandler } from './asyncHandler';

export const booksRouter = Router();

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** GET /api/genres → the genres that have books, in display order, plus a book count per genre. */
booksRouter.get(
  '/genres',
  asyncHandler(async (_req, res) => {
    const rows = await Book.aggregate<{ _id: string; n: number }>([{ $group: { _id: '$category', n: { $sum: 1 } } }]);
    const counts = Object.fromEntries(GENRES.map((g) => [g, rows.find((r) => r._id === g)?.n ?? 0]));
    // Only genres that currently have books, in display order (an empty genre is a dead end).
    const items = GENRES.filter((g) => counts[g] > 0);
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ items, counts: Object.fromEntries(items.map((g) => [g, counts[g]])) });
  }),
);

/** Search scope for `q`: both fields (default), title only or author only. */
export const SEARCH_FIELDS = ['all', 'title', 'author'] as const;
/** Result orderings; `title` (A→Z) is the default. */
export const SORTS = ['title', 'popular', 'rating', 'price_asc', 'price_desc', 'year_desc', 'year_asc'] as const;

const SORT_SPEC: Record<(typeof SORTS)[number], Record<string, 1 | -1>> = {
  title: { title: 1 },
  // Popularity from Goodreads' 2025 most-read lists (overall top 12 first, then the genre lists).
  popular: { popularityRank: 1, title: 1 },
  rating: { rating: -1, ratingCount: -1, title: 1 },
  price_asc: { priceCents: 1, title: 1 },
  price_desc: { priceCents: -1, title: 1 },
  year_desc: { publishedYear: -1, title: 1 },
  year_asc: { publishedYear: 1, title: 1 },
};

const optionalInt = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.coerce.number().int(`${label} must be a whole number.`).min(min).max(max).optional(),
  );
const optionalPrice = (label: string) =>
  z.preprocess(
    (v) => (v === '' || v === undefined ? undefined : v),
    z.coerce.number().min(0, `${label} cannot be negative.`).max(10_000).optional(),
  );

const listQuery = z
  .object({
    q: z.string().trim().max(100, 'Search must be at most 100 characters.').optional(),
    in: z.enum(SEARCH_FIELDS).default('all'),
    // One genre or several, comma-separated: `genre=Fantasy,Horror` matches either.
    genre: z
      .string()
      .optional()
      .transform((g) => (g ? [...new Set(g.split(',').map((s) => s.trim()).filter(Boolean))] : []))
      .refine((gs) => gs.every((g) => (GENRES as readonly string[]).includes(g)), 'Unknown genre.'),
    yearFrom: optionalInt(1, 3000, 'yearFrom'),
    yearTo: optionalInt(1, 3000, 'yearTo'),
    // Prices in euros, inclusive.
    priceMin: optionalPrice('priceMin'),
    priceMax: optionalPrice('priceMax'),
    // Minimum average rating (e.g. 4 → "4★ & up") and bestsellers only.
    minRating: z.preprocess((v) => (v === '' || v === undefined ? undefined : v), z.coerce.number().min(0).max(5).optional()),
    bestseller: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
    sort: z.enum(SORTS).default('title'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(24).default(12),
    // Extension used by the Home page ("Staff picks"): comma-separated book ids, max 24.
    ids: z
      .string()
      .regex(/^\d+(,\d+){0,23}$/, 'ids must be a comma-separated list of book ids.')
      .transform((v) => v.split(',').map(Number))
      .optional(),
  })
  .refine((v) => v.yearFrom === undefined || v.yearTo === undefined || v.yearFrom <= v.yearTo, {
    message: 'yearFrom must not be after yearTo.',
    path: ['yearFrom'],
  })
  .refine((v) => v.priceMin === undefined || v.priceMax === undefined || v.priceMin <= v.priceMax, {
    message: 'priceMin must not be above priceMax.',
    path: ['priceMin'],
  });

/**
 * GET /api/books?q=&in=&genre=&yearFrom=&yearTo=&priceMin=&priceMax=&minRating=&bestseller=&sort=&page=&limit=
 * `q` is a case-insensitive partial match on title, author or both (`in`).
 */
booksRouter.get(
  '/books',
  asyncHandler(async (req, res) => {
    const { q, in: field, genre, yearFrom, yearTo, priceMin, priceMax, minRating, bestseller, sort, page, limit, ids } = listQuery.parse(req.query);
    const filter: Record<string, unknown> = {};
    if (ids) filter.id = { $in: ids };
    if (genre.length === 1) filter.category = genre[0];
    else if (genre.length > 1) filter.category = { $in: genre };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      if (field === 'title') filter.title = rx;
      else if (field === 'author') filter.author = rx;
      else filter.$or = [{ title: rx }, { author: rx }];
    }
    if (yearFrom !== undefined || yearTo !== undefined) {
      filter.publishedYear = { ...(yearFrom !== undefined && { $gte: yearFrom }), ...(yearTo !== undefined && { $lte: yearTo }) };
    }
    if (priceMin !== undefined || priceMax !== undefined) {
      filter.priceCents = {
        ...(priceMin !== undefined && { $gte: Math.round(priceMin * 100) }),
        ...(priceMax !== undefined && { $lte: Math.round(priceMax * 100) }),
      };
    }
    if (minRating !== undefined) filter.rating = { $gte: minRating };
    if (bestseller) filter.goodreadsList = 'Overall';
    const [items, total] = await Promise.all([
      Book.find(filter)
        .collation({ locale: 'en', strength: 1 })
        .sort(SORT_SPEC[sort])
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Book.countDocuments(filter),
    ]);
    res.json({ items: items.map(toPublicBook), page, limit, total, totalPages: Math.ceil(total / limit) });
  }),
);

const idParam = z.object({ id: z.coerce.number().int().min(1, 'Book id must be a positive number.') });

/**
 * GET /api/books/:id → { book (with description), myRating (logged-in reader's stars or null), byAuthor: other books by the same author,
 * related: up to 4 other books in the same genre, most popular first }.
 */
booksRouter.get(
  '/books/:id',
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const book = await Book.findOne({ id }).lean();
    if (!book) throw new AppError(404, 'BOOK_NOT_FOUND', 'We could not find that book.');
    // One round trip for the rest: the reader's own rating doesn't depend on the book document.
    const user = readUser(req);
    const [byAuthor, related, mine] = await Promise.all([
      Book.find({ author: book.author, id: { $ne: id } }).sort({ popularityRank: 1, title: 1 }).limit(4).lean(),
      Book.find({ category: book.category, id: { $ne: id }, author: { $ne: book.author } }).sort({ popularityRank: 1, title: 1 }).limit(4).lean(),
      user ? Rating.findOne({ bookId: id, userId: user.id }, { stars: 1 }).lean() : null,
    ]);
    // `myRating` is personal, so this response must not be cached by shared caches.
    res.set('Cache-Control', 'private, no-cache');
    res.json({
      book: toPublicBookDetail(book),
      myRating: mine?.stars ?? null,
      byAuthor: byAuthor.map(toPublicBook),
      related: related.map(toPublicBook),
    });
  }),
);

const ratingBody = z.object({ stars: z.number().int('Stars must be a whole number.').min(1, 'Pick 1 to 5 stars.').max(5, 'Pick 1 to 5 stars.') });

/** PUT /api/books/:id/rating { stars: 1–5 } — the logged-in reader rates a book (again = replace). */
booksRouter.put(
  '/books/:id/rating',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const { stars } = ratingBody.parse(req.body);
    if (!(await Book.exists({ id }))) throw new AppError(404, 'BOOK_NOT_FOUND', 'We could not find that book.');
    await Rating.updateOne({ bookId: id, userId: req.user!.id }, { $set: { stars } }, { upsert: true });
    const { rating, ratingCount } = await recomputeBookRating(id);
    res.json({ myRating: stars, rating, ratingCount });
  }),
);
