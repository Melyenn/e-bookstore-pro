import { Schema, model, models, type Model, type Types } from 'mongoose';

/** One book in a placed order, frozen as it was bought (title and price don't follow later catalog changes). */
export interface OrderLineDoc {
  bookId: number;
  title: string;
  author: string;
  category: string;
  coverImage: string | null;
  unitPriceCents: number;
  quantity: number;
}

/** A placed (demo-paid) order. There is no status: an order is simply "placed". */
export interface OrderDoc {
  _id: Types.ObjectId;
  /** Shown to the reader, e.g. "EB-MAB3K9Q2". */
  reference: string;
  userId: string;
  lines: OrderLineDoc[];
  amountCents: number;
  currency: 'EUR';
  createdAt: Date;
}

const lineSchema = new Schema<OrderLineDoc>(
  {
    bookId: { type: Number, required: true },
    title: { type: String, required: true },
    author: { type: String, required: true },
    category: { type: String, required: true },
    coverImage: { type: String, default: null },
    unitPriceCents: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const orderSchema = new Schema<OrderDoc>(
  {
    reference: { type: String, required: true, unique: true },
    userId: { type: String, required: true },
    lines: { type: [lineSchema], required: true },
    amountCents: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, enum: ['EUR'], default: 'EUR' },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);
// "My orders", newest first.
orderSchema.index({ userId: 1, createdAt: -1 });

export const Order: Model<OrderDoc> = (models.Order as Model<OrderDoc>) || model<OrderDoc>('Order', orderSchema);

/** Public JSON shape. */
export function toPublicOrder(o: OrderDoc) {
  return {
    reference: o.reference,
    createdAt: o.createdAt.toISOString(),
    amountCents: o.amountCents,
    currency: o.currency,
    lines: o.lines.map((l) => ({
      bookId: l.bookId,
      title: l.title,
      author: l.author,
      category: l.category,
      coverImage: l.coverImage ?? null,
      unitPriceCents: l.unitPriceCents,
      quantity: l.quantity,
    })),
  };
}
