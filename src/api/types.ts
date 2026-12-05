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

/** The order about to be paid for, priced by the server. */
export interface CheckoutQuote {
  amountCents: number;
  currency: 'EUR';
  lines: CheckoutLine[];
}

/** A placed order (no status: once placed, it's simply placed). Lines keep the title and price paid. */
export interface Order {
  reference: string;
  /** ISO date-time. */
  createdAt: string;
  amountCents: number;
  currency: 'EUR';
  lines: CheckoutLine[];
}
