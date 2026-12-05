/**
 * Upserts the catalog from data/books.json (by id, so it is safe to re-run) and, if
 * DEMO_USER_EMAIL/DEMO_USER_PASSWORD are set, a fallback demo account.
 *   npm run seed
 */
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import books from '../data/books.json';
import { GENRES } from '../server/constants/genres';
import { connectDb } from '../server/db';
import { Book } from '../server/models/Book';
import { PendingSignup } from '../server/models/PendingSignup';
import { User } from '../server/models/User';

interface SeedBook {
  id: number;
  title: string;
  author: string;
  price: number;
  currency: string;
  category: string;
  cover_image: string | null;
}

export async function seed({ quiet = false } = {}) {
  const data = books as SeedBook[];
  for (const g of GENRES) {
    const n = data.filter((b) => b.category === g).length;
    if (n < 3) throw new Error(`Genre "${g}" has only ${n} books (need ≥ 3)`);
  }
  await connectDb();
  await Promise.all([Book.syncIndexes(), User.syncIndexes(), PendingSignup.syncIndexes()]);

  await Book.bulkWrite(
    data.map((b) => ({
      updateOne: {
        filter: { id: b.id },
        update: {
          $set: {
            id: b.id,
            title: b.title,
            author: b.author,
            category: b.category,
            priceCents: Math.round(b.price * 100), // euros in the seed file → integer cents in the DB
            currency: 'EUR',
            coverImage: b.cover_image,
          },
        },
        upsert: true,
      },
    })),
  );
  const removed = await Book.deleteMany({ id: { $nin: data.map((b) => b.id) } });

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
    console.log(`Seeded ${data.length} books across ${GENRES.length} genres (removed ${removed.deletedCount} stale).`);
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
