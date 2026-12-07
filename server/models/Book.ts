import { Schema, model, models, type Model } from 'mongoose';
import { GENRES } from '../constants/genres';

export interface BookDoc {
  id: number;
  title: string;
  author: string;
  /** Short blurb shown on the book page (not included in list responses). */
  description: string;
  category: string;
  publishedYear: number;
  /** Full first-publication date (YYYY-MM-DD) when known. */
  publishedDate?: string | null;
  publisher?: string | null;
  /** Goodreads 2025 most-read list the book is on: "Overall" (top 12) or a genre list such as "Fantasy". */
  goodreadsList?: string | null;
  /** Position in that list (1 = most read). */
  goodreadsRank?: number | null;
  /** Store-wide popularity order derived from the Goodreads lists (1 = most popular); drives "Popular". */
  popularityRank?: number | null;
  /** Average of this store's readers' ratings (0 when nobody has rated yet; see recomputeRating). */
  rating: number;
  ratingCount: number;
  priceCents: number;
  currency: 'EUR';
  coverImage: string | null;
  /** ISBN-13s of this book's editions, best first, for the "Read a sample" viewer (scripts/fetch-previews.ts). */
  previewIsbns: string[];
}

const bookSchema = new Schema<BookDoc>(
  {
    id: { type: Number, required: true, unique: true },
    title: { type: String, required: true },
    author: { type: String, required: true },
    description: { type: String, default: '' },
    category: { type: String, required: true, enum: GENRES, index: true },
    publishedYear: { type: Number, required: true, min: 1, index: true },
    publishedDate: { type: String, default: null },
    publisher: { type: String, default: null },
    goodreadsList: { type: String, default: null },
    goodreadsRank: { type: Number, default: null },
    popularityRank: { type: Number, default: null, index: true },
    rating: { type: Number, required: true, min: 0, max: 5, default: 0 },
    ratingCount: { type: Number, required: true, min: 0, default: 0 },
    priceCents: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, enum: ['EUR'], default: 'EUR' },
    coverImage: { type: String, default: null },
    previewIsbns: { type: [String], default: [] },
  },
  { versionKey: false },
);

export const Book: Model<BookDoc> = (models.Book as Model<BookDoc>) || model<BookDoc>('Book', bookSchema);

/** Public JSON shape (API contract §5.1). */
/** Book page shape: the list fields plus the description. */
export function toPublicBookDetail(b: BookDoc) {
  return { ...toPublicBook(b), description: b.description ?? '', publishedDate: b.publishedDate ?? null, publisher: b.publisher ?? null, previewIsbns: b.previewIsbns ?? [] };
}

export function toPublicBook(b: BookDoc) {
  return {
    id: b.id,
    title: b.title,
    author: b.author,
    category: b.category,
    publishedYear: b.publishedYear,
    rating: b.rating,
    ratingCount: b.ratingCount,
    // Bestseller = one of Goodreads' 12 most-read books of 2025 overall.
    bestseller: b.goodreadsList === 'Overall',
    goodreadsList: b.goodreadsList ?? null,
    goodreadsRank: b.goodreadsRank ?? null,
    priceCents: b.priceCents,
    currency: b.currency,
    coverImage: b.coverImage ?? null,
  };
}
