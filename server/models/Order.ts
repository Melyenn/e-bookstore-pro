import { Schema, model, models, type Model, type Types } from 'mongoose';
import { SHIPPING_METHODS, type ShippingMethod } from '../constants/shipping';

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

/** Where the parcel goes, as the reader entered it: who, a number to call, and the address itself. */
export interface ShippingAddressDoc {
  fullName: string;
  phone: string;
  /** Street, postal code and city, free-form (the reader's own lines). */
  address: string;
}

/** Fields an order may carry from when the address was a set of separate inputs. */
interface LegacyAddressDoc {
  street?: string;
  extra?: string;
  postalCode?: string;
  city?: string;
  country?: string;
}

/** A placed (demo-paid) order. There is no status: an order is simply "placed". */
export interface OrderDoc {
  _id: Types.ObjectId;
  /** Shown to the reader, e.g. "EB-MAB3K9Q2". */
  reference: string;
  userId: string;
  lines: OrderLineDoc[];
  /** The books only, VAT included. */
  itemsCents: number;
  shippingMethod: ShippingMethod;
  /** What delivery cost on this order (0 = free-delivery threshold reached). */
  shippingCents: number;
  shippingAddress: ShippingAddressDoc;
  /** What the reader paid: books + delivery. */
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

const addressSchema = new Schema<ShippingAddressDoc>(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    address: { type: String, required: true },
  },
  // Orders written before the address was three fields keep their own keys; see `toPublicOrder`.
  { _id: false, strict: false },
);

const orderSchema = new Schema<OrderDoc>(
  {
    reference: { type: String, required: true, unique: true },
    userId: { type: String, required: true },
    lines: { type: [lineSchema], required: true },
    itemsCents: { type: Number, required: true, min: 0 },
    shippingMethod: { type: String, required: true, enum: SHIPPING_METHODS },
    shippingCents: { type: Number, required: true, min: 0 },
    shippingAddress: { type: addressSchema, required: true },
    amountCents: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, enum: ['EUR'], default: 'EUR' },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);
// "My orders", newest first.
orderSchema.index({ userId: 1, createdAt: -1 });

export const Order: Model<OrderDoc> = (models.Order as Model<OrderDoc>) || model<OrderDoc>('Order', orderSchema);

/**
 * Public JSON shape. Orders placed before the shop delivered anywhere have no address or delivery
 * on them, so those fields are null rather than a crash: an old receipt still has to open.
 * Orders from when the address was a set of separate inputs are folded into the one address line.
 */
export function toPublicOrder(o: OrderDoc) {
  const address = o.shippingAddress as (ShippingAddressDoc & LegacyAddressDoc) | undefined;
  const legacyLine = address && [address.street, address.extra, [address.postalCode, address.city].filter(Boolean).join(' '), address.country].filter(Boolean).join(', ');
  const shippingCents = o.shippingCents ?? 0;
  return {
    reference: o.reference,
    createdAt: o.createdAt.toISOString(),
    itemsCents: o.itemsCents ?? o.amountCents - shippingCents,
    shippingMethod: o.shippingMethod ?? null,
    shippingCents,
    shippingAddress: address
      ? { fullName: address.fullName, phone: address.phone ?? '', address: address.address ?? legacyLine ?? '' }
      : null,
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
