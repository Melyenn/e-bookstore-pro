import { Schema, model, models, type Model } from 'mongoose';

/** One reader's star rating for one book (1–5). Rating again replaces the earlier value. */
export interface RatingDoc {
  bookId: number;
  userId: string;
  stars: number;
  updatedAt?: Date;
}

const ratingSchema = new Schema<RatingDoc>(
  {
    bookId: { type: Number, required: true, index: true },
    userId: { type: String, required: true },
    stars: { type: Number, required: true, min: 1, max: 5 },
  },
  { versionKey: false, timestamps: { createdAt: false, updatedAt: true } },
);
ratingSchema.index({ bookId: 1, userId: 1 }, { unique: true });

export const Rating: Model<RatingDoc> = (models.Rating as Model<RatingDoc>) || model<RatingDoc>('Rating', ratingSchema);
