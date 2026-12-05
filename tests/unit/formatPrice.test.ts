import { describe, expect, it } from 'vitest';
import { formatPrice } from '../../src/lib/formatPrice';

// Intl uses a non-breaking space before the euro sign.
const n = (s: string) => s.replace(/\u00a0/g, ' ');

describe('formatPrice', () => {
  it('formats cents with German conventions', () => {
    expect(n(formatPrice(1499))).toBe('14,99 €');
    expect(n(formatPrice(890))).toBe('8,90 €');
    expect(n(formatPrice(0))).toBe('0,00 €');
    expect(n(formatPrice(123456))).toBe('1.234,56 €');
  });
});
