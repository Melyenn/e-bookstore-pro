/**
 * Upserts the catalog from data/books.json (real books only; by id, so it is safe to re-run),
 * removes any book that is no longer in that file, and, if DEMO_USER_EMAIL/DEMO_USER_PASSWORD are
 * set, creates a fallback demo account.
 *   npm run seed
 */
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import catalog from '../data/books.json';
import { GENRES } from '../server/constants/genres';
import { connectDb } from '../server/db';
import { Book } from '../server/models/Book';
import { Order } from '../server/models/Order';
import { PendingSignup } from '../server/models/PendingSignup';
import { Rating } from '../server/models/Rating';
import { recomputeRating } from '../server/services/ratings';
import { User } from '../server/models/User';

interface SeedBook {
  id: number;
  title: string;
  author: string;
  description: string;
  price: number;
  currency: string;
  category: string;
  published_year: number;
  cover_image: string | null;
  published_date?: string | null;
  publisher?: string;
  goodreads_list?: string;
  goodreads_rank?: number;
  preview_isbns?: string[];
}

export async function seed({ quiet = false } = {}) {
  // Only real books (Goodreads' most-read lists of 2025; real metadata and covers).
  const data = catalog.books as SeedBook[];
  // Popularity: the overall top 12 in rank order, then the genre lists by position (then title).
  const ordered = [...data].sort(
    (a, b) =>
      Number(b.goodreads_list === 'Overall') - Number(a.goodreads_list === 'Overall') ||
      (a.goodreads_rank ?? 99) - (b.goodreads_rank ?? 99) ||
      a.title.localeCompare(b.title),
  );
  const popularity = new Map(ordered.map((b, i) => [b.id, i + 1]));
  const unknown = data.filter((b) => !(GENRES as readonly string[]).includes(b.category));
  if (unknown.length) throw new Error(`Unknown genre for: ${unknown.map((b) => b.title).join(', ')}`);
  await connectDb();
  await Promise.all([Book.syncIndexes(), User.syncIndexes(), PendingSignup.syncIndexes(), Rating.syncIndexes(), Order.syncIndexes()]);

  await Book.bulkWrite(
    data.map((b) => ({
      updateOne: {
        filter: { id: b.id },
        update: {
          // Drop fields from the old mock catalog (baseline ratings, mock sales).
          $unset: { ratingBaseAvg: '', ratingBaseCount: '', sales30d: '' },
          $set: {
            id: b.id,
            title: b.title,
            author: b.author,
            description: b.description,
            category: b.category,
            publishedYear: b.published_year,
            priceCents: Math.round(b.price * 100), // euros in the seed file → integer cents in the DB
            currency: 'EUR',
            coverImage: b.cover_image,
            publishedDate: b.published_date ?? null,
            publisher: b.publisher ?? null,
            goodreadsList: b.goodreads_list ?? null,
            goodreadsRank: b.goodreads_rank ?? null,
            popularityRank: popularity.get(b.id) ?? null,
            previewIsbns: b.preview_isbns ?? [],
          },
        },
        upsert: true,
      },
    })),
  );
  const keep = data.map((b) => b.id);
  const removed = await Book.deleteMany({ id: { $nin: keep } });
  await Rating.deleteMany({ bookId: { $nin: keep } });
  await recomputeRating();

  const demoEmail = process.env.DEMO_USER_EMAIL?.trim().toLowerCase();
  const demoPassword = process.env.DEMO_USER_PASSWORD;
  if (demoEmail && demoPassword) {
    await User.updateOne(
      { email: demoEmail },
      { $set: { email: demoEmail, passwordHash: await bcrypt.hash(demoPassword, 10) } },
      { upsert: true },
    );
  }
  if (!quiet) {
    console.log(`Seeded ${data.length} books across ${new Set(data.map((b) => b.category)).size} genres (removed ${removed.deletedCount} others).`);
    if (demoEmail) console.log(`Demo user: ${demoEmail}`);
  }
}

if (require.main === module) {
  seed()
    .then(() => mongoose.disconnect())
    .catch(async (err) => {
      console.error(err);
      await mongoose.disconnect();
      process.exit(1);
    });
}
