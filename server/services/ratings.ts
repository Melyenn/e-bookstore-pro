import { Book } from '../models/Book';
import { Rating } from '../models/Rating';

/**
 * One book's version of recomputeRating, in two round trips (aggregate + update), returning the new values.
 * Used on every "rate this book" request, where DB latency is what the reader waits for.
 */
export async function recomputeBookRating(bookId: number): Promise<{ rating: number; ratingCount: number }> {
  const [agg] = await Rating.aggregate<{ sum: number; n: number }>([
    { $match: { bookId } },
    { $group: { _id: null, sum: { $sum: '$stars' }, n: { $sum: 1 } } },
  ]);
  const ratingCount = agg?.n ?? 0;
  const rating = ratingCount ? Math.round((agg!.sum / ratingCount) * 10) / 10 : 0;
  await Book.updateOne({ id: bookId }, { $set: { rating, ratingCount } });
  return { rating, ratingCount };
}

/**
 * Recomputes the shown rating of the given books (all books when omitted): the average of this
 * store's readers' stars, rounded to one decimal (0 / 0 ratings until someone rates the book).
 */
export async function recomputeRating(bookIds?: number[]) {
  const match = bookIds ? { bookId: { $in: bookIds } } : {};
  const sums = await Rating.aggregate<{ _id: number; sum: number; n: number }>([
    { $match: match },
    { $group: { _id: '$bookId', sum: { $sum: '$stars' }, n: { $sum: 1 } } },
  ]);
  const byId = new Map(sums.map((s) => [s._id, s]));
  const books = await Book.find(bookIds ? { id: { $in: bookIds } } : {}, { id: 1 }).lean();
  await Book.bulkWrite(
    books.map((b) => {
      const mine = byId.get(b.id);
      const count = mine?.n ?? 0;
      const rating = count ? Math.round((mine!.sum / count) * 10) / 10 : 0;
      return { updateOne: { filter: { id: b.id }, update: { $set: { rating, ratingCount: count } } } };
    }),
  );
}
