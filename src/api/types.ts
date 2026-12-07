export interface Book {
  id: number;
  title: string;
  author: string;
  category: string;
  publishedYear: number;
  rating: number;
  ratingCount: number;
  bestseller: boolean;
  /** Goodreads 2025 most-read list ("Overall" = top 12, or a genre list) and position in it. */
  goodreadsList: string | null;
  goodreadsRank: number | null;
  priceCents: number;
  currency: 'EUR';
  coverImage: string | null;
}

/** Book page: the list fields plus a short description. */
export interface BookDetail extends Book {
  description: string;
  /** YYYY-MM-DD when known. */
  publishedDate: string | null;
  publisher: string | null;
  /** ISBN-13s for the publisher's free sample (Google Books viewer); empty = no preview. */
  previewIsbns: string[];
}

export interface BookDetailResponse {
  book: BookDetail;
  /** The logged-in reader's own stars for this book, or null. */
  myRating: number | null;
  /** Other books by the same author. */
  byAuthor: Book[];
  /** Other popular books in the same genre. */
  related: Book[];
}

export interface RateBookResponse {
  myRating: number;
  rating: number;
  ratingCount: number;
}

export interface BooksPage {
  items: Book[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface GenresResponse {
  items: string[];
  counts: Record<string, number>;
}

export interface User {
  id: string;
  email: string;
}

export interface CheckoutLine {
  bookId: number;
  title: string;
  author: string;
  category: string;
  coverImage: string | null;
  unitPriceCents: number;
  quantity: number;
}

export type ShippingMethod = 'standard' | 'express';

/** Where the parcel goes: who, a number the courier can call, and the address itself. */
export interface ShippingAddress {
  fullName: string;
  phone: string;
  /** Street, postal code and city, as the reader wrote them. */
  address: string;
}

/** One delivery method, priced by the server for this order. */
export interface ShippingOption {
  method: ShippingMethod;
  label: string;
  /** What it costs on this order: 0 once `freeFromCents` is reached. */
  cents: number;
  /** The list price, so the UI can show "2,99 €" struck through next to "Free". */
  fullCents: number;
  freeFromCents: number | null;
  freeApplied: boolean;
  /** Working days, [from, to]. */
  etaDays: [number, number];
}

/** The amounts every money summary shows: books, delivery and what the reader pays. */
export interface OrderAmounts {
  itemsCents: number;
  amountCents: number;
  currency: 'EUR';
}

/** The order about to be paid for, priced by the server. */
export interface CheckoutQuote extends OrderAmounts {
  lines: CheckoutLine[];
  shipping: ShippingOption;
  /** Every delivery method, priced for this order. */
  shippingOptions: ShippingOption[];
}

/**
 * A placed order (no status: once placed, it's simply placed). Lines keep the title and price paid.
 * The delivery fields are null on orders placed before the shop shipped anything.
 */
export interface Order extends OrderAmounts {
  reference: string;
  /** ISO date-time. */
  createdAt: string;
  lines: CheckoutLine[];
  shippingMethod: ShippingMethod | null;
  shippingCents: number;
  shippingAddress: ShippingAddress | null;
}
