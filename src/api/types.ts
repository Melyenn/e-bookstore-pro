export interface Book {
  id: number;
  title: string;
  author: string;
  category: string;
  priceCents: number;
  currency: 'EUR';
  coverImage: string | null;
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

export interface PaymentIntentLine {
  bookId: number;
  title: string;
  author: string;
  category: string;
  unitPriceCents: number;
  quantity: number;
}

export interface PaymentIntentResponse {
  clientSecret: string;
  amountCents: number;
  currency: 'EUR';
  lines: PaymentIntentLine[];
  mode: 'stripe' | 'mock';
}
