import { Schema, model, models, type Model } from 'mongoose';
import { GENRES } from '../constants/genres';

export interface BookDoc {
  id: number;
  title: string;
  author: string;
  category: string;
  priceCents: number;
  currency: 'EUR';
  coverImage: string | null;
}

const bookSchema = new Schema<BookDoc>(
  {
    id: { type: Number, required: true, unique: true },
    title: { type: String, required: true },
    author: { type: String, required: true },
    category: { type: String, required: true, enum: GENRES, index: true },
    priceCents: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, enum: ['EUR'], default: 'EUR' },
    coverImage: { type: String, default: null },
  },
  { versionKey: false },
);

export const Book: Model<BookDoc> = (models.Book as Model<BookDoc>) || model<BookDoc>('Book', bookSchema);

/** Public JSON shape (API contract §5.1). */
export function toPublicBook(b: BookDoc) {
  return {
    id: b.id,
    title: b.title,
    author: b.author,
    category: b.category,
    priceCents: b.priceCents,
    currency: b.currency,
    coverImage: b.coverImage ?? null,
  };
}
