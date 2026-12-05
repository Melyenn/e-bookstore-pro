import { describe, expect, it } from 'vitest';
import { surname } from '../../src/lib/covers';
import { safeReturnTo } from '../../src/lib/returnTo';
import { pageList } from '../../src/features/catalog/Pagination';
import { luhnValid, mockCharge } from '../../src/features/checkout/mockCard';

describe('safeReturnTo', () => {
  it('keeps same-site paths', () => {
    expect(safeReturnTo('/books?genre=Fantasy')).toBe('/books?genre=Fantasy');
    expect(safeReturnTo('/cart')).toBe('/cart');
  });
  it('rejects open redirects and auth loops', () => {
    expect(safeReturnTo('https://evil.example')).toBe('/books');
    expect(safeReturnTo('//evil.example')).toBe('/books');
    expect(safeReturnTo('/\\evil.example')).toBe('/books');
    expect(safeReturnTo('/login?returnTo=/cart')).toBe('/books');
    expect(safeReturnTo(null)).toBe('/books');
  });
});

describe('pageList', () => {
  it('shows first, last and neighbours with gaps', () => {
    expect(pageList(1, 6)).toEqual([1, 2, '…', 6]);
    expect(pageList(4, 9)).toEqual([1, 2, 3, 4, 5, '…', 9]); // a single hidden page is shown, not '…'
    expect(pageList(5, 9)).toEqual([1, '…', 4, 5, 6, '…', 9]);
    expect(pageList(3, 6)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(pageList(1, 1)).toEqual([1]);
  });
});

describe('demo card form', () => {
  const now = new Date('2026-12-05');
  it('accepts the success test card and declines the decline card', () => {
    expect(luhnValid('4242424242424242')).toBe(true);
    expect(mockCharge('4242 4242 4242 4242', '12 / 30', '123', now)).toEqual({ ok: true });
    expect(mockCharge('4000 0000 0000 0002', '12 / 30', '123', now)).toMatchObject({ ok: false, message: expect.stringContaining('declined') });
  });
  it('validates number, expiry and CVC', () => {
    expect(mockCharge('4242 4242 4242 4241', '12 / 30', '123', now)).toMatchObject({ ok: false, field: 'number' });
    expect(mockCharge('4242 4242 4242 4242', '11 / 26', '123', now)).toMatchObject({ ok: false, field: 'expiry' });
    expect(mockCharge('4242 4242 4242 4242', '12 / 30', '1', now)).toMatchObject({ ok: false, field: 'cvc' });
  });
});

describe('surname', () => {
  it('keeps name particles', () => {
    expect(surname('Ursula K. Le Guin')).toBe('Le Guin');
    expect(surname('Johann Wolfgang von Goethe')).toBe('von Goethe');
    expect(surname('J.R.R. Tolkien')).toBe('Tolkien');
  });
});

import { bookPath, parseBookId } from '../../src/lib/bookPath';

describe('bookPath / parseBookId', () => {
  it('builds readable URLs and reads the id back', () => {
    expect(bookPath({ id: 13, title: 'The Hobbit' })).toBe('/books/13-the-hobbit');
    expect(bookPath({ id: 8, title: 'Jane Eyre' })).toBe('/books/8-jane-eyre');
    expect(bookPath({ id: 66, title: 'Duino Elegies' })).toBe('/books/66-duino-elegies');
    expect(bookPath({ id: 52, title: 'Thinking, Fast and Slow' })).toBe('/books/52-thinking-fast-and-slow');
    expect(bookPath({ id: 1, title: 'Café Über' })).toBe('/books/1-cafe-uber');
    expect(parseBookId('13-the-hobbit')).toBe(13);
    expect(parseBookId('13')).toBe(13);
    expect(parseBookId('abc')).toBeNull();
    expect(parseBookId('0')).toBeNull();
    expect(parseBookId('13abc')).toBeNull();
    expect(parseBookId(undefined)).toBeNull();
  });
});
