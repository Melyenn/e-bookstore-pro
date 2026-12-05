import type { Book } from '../../api/types';

export const MAX_QUANTITY = 10;

/** A cart line keeps a snapshot for display; the server re-prices everything at checkout. */
export interface CartItem {
  bookId: number;
  title: string;
  author: string;
  category: string;
  priceCents: number;
  coverImage: string | null;
  quantity: number;
}

export type CartAction =
  | { type: 'load'; items: CartItem[] }
  | { type: 'add'; book: Book }
  | { type: 'setQuantity'; bookId: number; quantity: number }
  | { type: 'remove'; bookId: number }
  | { type: 'clear' };

const clamp = (q: number) => Math.min(MAX_QUANTITY, Math.max(1, Math.round(q)));

export function addBook(items: CartItem[], book: Book): CartItem[] {
  const existing = items.find((i) => i.bookId === book.id);
  if (existing) {
    return items.map((i) => (i.bookId === book.id ? { ...i, quantity: clamp(i.quantity + 1) } : i));
  }
  return [
    ...items,
    {
      bookId: book.id,
      title: book.title,
      author: book.author,
      category: book.category,
      priceCents: book.priceCents,
      coverImage: book.coverImage,
      quantity: 1,
    },
  ];
}

export function cartReducer(items: CartItem[], action: CartAction): CartItem[] {
  switch (action.type) {
    case 'load':
      return action.items;
    case 'add':
      return addBook(items, action.book);
    case 'setQuantity':
      return items.map((i) => (i.bookId === action.bookId ? { ...i, quantity: clamp(action.quantity) } : i));
    case 'remove':
      return items.filter((i) => i.bookId !== action.bookId);
    case 'clear':
      return [];
  }
}

export const cartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.quantity, 0);
export const cartSubtotalCents = (items: CartItem[]) => items.reduce((sum, i) => sum + i.priceCents * i.quantity, 0);

/** Defensive parse of whatever is in localStorage. */
export function sanitizeStoredCart(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (i): i is CartItem =>
        i && typeof i.bookId === 'number' && typeof i.title === 'string' && typeof i.priceCents === 'number' && typeof i.quantity === 'number',
    )
    .map((i) => ({ ...i, author: i.author ?? '', category: i.category ?? '', coverImage: i.coverImage ?? null, quantity: clamp(i.quantity) }));
}
