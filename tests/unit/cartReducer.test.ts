import { describe, expect, it } from 'vitest';
import type { Book } from '../../src/api/types';
import { MAX_QUANTITY, cartCount, cartReducer, cartSubtotalCents, sanitizeStoredCart } from '../../src/features/cart/cartReducer';

const book = (id: number, priceCents: number): Book => ({
  id,
  title: `Book ${id}`,
  author: 'Author',
  category: 'Fantasy',
  publishedYear: 2000,
  rating: 4,
  ratingCount: 10,
  bestseller: false,
  goodreadsList: null,
  goodreadsRank: null,
  priceCents,
  currency: 'EUR',
  coverImage: null,
});

describe('cartReducer', () => {
  it('adds a new line, then increments the same book', () => {
    let s = cartReducer([], { type: 'add', book: book(1, 1299) });
    s = cartReducer(s, { type: 'add', book: book(1, 1299) });
    expect(s).toHaveLength(1);
    expect(s[0].quantity).toBe(2);
  });

  it('computes count and subtotal in integer cents', () => {
    let s = cartReducer([], { type: 'add', book: book(1, 1299) });
    s = cartReducer(s, { type: 'add', book: book(2, 1499) });
    s = cartReducer(s, { type: 'setQuantity', bookId: 1, quantity: 2 });
    expect(cartCount(s)).toBe(3);
    expect(cartSubtotalCents(s)).toBe(2 * 1299 + 1499); // 4097 = 40,97 €
  });

  it('clamps quantities to 1..MAX', () => {
    let s = cartReducer([], { type: 'add', book: book(1, 100) });
    s = cartReducer(s, { type: 'setQuantity', bookId: 1, quantity: 0 });
    expect(s[0].quantity).toBe(1);
    s = cartReducer(s, { type: 'setQuantity', bookId: 1, quantity: 99 });
    expect(s[0].quantity).toBe(MAX_QUANTITY);
    s = cartReducer(s, { type: 'add', book: book(1, 100) });
    expect(s[0].quantity).toBe(MAX_QUANTITY);
  });

  it('removes and clears', () => {
    let s = cartReducer([], { type: 'add', book: book(1, 100) });
    s = cartReducer(s, { type: 'add', book: book(2, 100) });
    s = cartReducer(s, { type: 'remove', bookId: 1 });
    expect(s.map((i) => i.bookId)).toEqual([2]);
    expect(cartReducer(s, { type: 'clear' })).toEqual([]);
  });

  it('ignores corrupt stored carts', () => {
    expect(sanitizeStoredCart('nope')).toEqual([]);
    expect(sanitizeStoredCart([{ bookId: 'x' }, { bookId: 1, title: 'A', priceCents: 100, quantity: 50 }])).toEqual([
      { bookId: 1, title: 'A', priceCents: 100, quantity: MAX_QUANTITY, author: '', category: '', coverImage: null },
    ]);
  });
});
