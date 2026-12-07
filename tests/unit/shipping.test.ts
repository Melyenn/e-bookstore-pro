import { describe, expect, it } from 'vitest';
import { addressSchema, quoteShipping, shippingOptions } from '../../server/services/shipping';
import { digitsOnly, formatAddress, formatEta, isAddressComplete, isDirtyAddress, validateAddress } from '../../src/features/checkout/shippingAddress';

describe('quoteShipping', () => {
  it('charges standard delivery below the threshold and gives it away above it', () => {
    expect(quoteShipping(1999, 'standard')).toMatchObject({ cents: 299, freeApplied: false });
    // The threshold itself is enough.
    expect(quoteShipping(2000, 'standard')).toMatchObject({ cents: 0, fullCents: 299, freeApplied: true });
    expect(quoteShipping(9999, 'standard').cents).toBe(0);
  });

  it('never gives express away, however large the order', () => {
    expect(quoteShipping(100_000, 'express')).toMatchObject({ cents: 599, freeFromCents: null, freeApplied: false });
  });

  it('offers both methods, labelled and priced for the order', () => {
    expect(shippingOptions(2500)).toEqual([
      expect.objectContaining({ method: 'standard', label: 'Standard delivery', cents: 0 }),
      expect.objectContaining({ method: 'express', label: 'Express delivery', cents: 599 }),
    ]);
  });
});

describe('addressSchema', () => {
  const valid = { fullName: 'Mary Nguyen', phone: '0901234567', address: '123 Nguyen Hue, Quan 1, TP. Ho Chi Minh' };

  it('trims what the reader typed', () => {
    expect(addressSchema.parse({ fullName: '  Mary Nguyen  ', phone: ' 0901234567 ', address: ' 123 Nguyen Hue, Quan 1, TP. Ho Chi Minh ' })).toEqual(valid);
  });

  it('wants a phone number of digits only', () => {
    expect(addressSchema.safeParse({ ...valid, phone: '0123456789' }).success).toBe(true);
    expect(addressSchema.safeParse({ ...valid, phone: '841234567890123' }).success).toBe(true); // 15 digits
    expect(addressSchema.safeParse({ ...valid, phone: '1234567' }).success).toBe(false); // too short
    expect(addressSchema.safeParse({ ...valid, phone: '8412345678901234' }).success).toBe(false); // too long
    expect(addressSchema.safeParse({ ...valid, phone: '+84 90 123 4567' }).success).toBe(false); // digits only
    expect(addressSchema.safeParse({ ...valid, phone: 'call me' }).success).toBe(false);
    expect(addressSchema.safeParse({ ...valid, phone: '' }).success).toBe(false);
  });

  it('takes the address as free text, but not an empty one', () => {
    // However a country writes an address, it is accepted as typed.
    expect(addressSchema.safeParse({ ...valid, address: 'Quan 1' }).success).toBe(true);
    expect(addressSchema.safeParse({ ...valid, address: 'Flat 2, 10 Downing St, London SW1A 2AA' }).success).toBe(true);
    const result = addressSchema.safeParse({ ...valid, address: '   ' });
    expect(result.success).toBe(false);
    expect(result.error!.issues[0]).toMatchObject({ path: ['address'], message: 'Please enter an address.' });
  });
});

describe('validateAddress (client-side mirror of the server rules)', () => {
  const valid = { fullName: 'Mary Nguyen', phone: '0901234567', address: '123 Nguyen Hue, Phuong Ben Nghe\nQuan 1, TP. Ho Chi Minh' };

  it('accepts a deliverable address', () => {
    expect(validateAddress(valid)).toEqual({});
    expect(isAddressComplete(valid)).toBe(true);
  });

  it('reports one message per empty or malformed field', () => {
    expect(validateAddress({ fullName: ' ', phone: '', address: '' })).toEqual({
      fullName: 'Please enter the name of the recipient.',
      phone: 'Please enter a phone number.',
      address: 'Please enter an address.',
    });
    expect(validateAddress({ ...valid, phone: 'call me' }).phone).toBe('A phone number is 8 to 15 digits, e.g. 0123456789.');
    expect(validateAddress({ ...valid, phone: '+84 90 123 4567' }).phone).toBe('A phone number is 8 to 15 digits, e.g. 0123456789.');
    expect(validateAddress({ ...valid, address: 'Quan 1' })).toEqual({}); // free text: anything goes
  });

  it('knows when leaving the page would lose what was typed', () => {
    const empty = { fullName: '', phone: '', address: '' };
    expect(isDirtyAddress(empty, null)).toBe(false); // nothing to lose
    expect(isDirtyAddress({ ...empty, fullName: 'Mary' }, null)).toBe(true);
    expect(isDirtyAddress(valid, null)).toBe(true);
    // Already remembered for this reader: leaving loses nothing…
    expect(isDirtyAddress(valid, valid)).toBe(false);
    expect(isDirtyAddress({ ...valid, fullName: '  Mary Nguyen  ' }, valid)).toBe(false);
    // …until they change something.
    expect(isDirtyAddress({ ...valid, phone: '0909999999' }, valid)).toBe(true);
  });

  it('keeps only digits in the phone field, at most 15 of them', () => {
    expect(digitsOnly('+84 90 123 4567')).toBe('84901234567');
    expect(digitsOnly('call me')).toBe('');
    expect(digitsOnly('1234567890123456789')).toBe('123456789012345');
  });

  it('writes the address and the delivery estimate as one line', () => {
    expect(formatAddress(valid)).toBe('Mary Nguyen · 0901234567 · 123 Nguyen Hue, Phuong Ben Nghe, Quan 1, TP. Ho Chi Minh');
    expect(formatEta([2, 4])).toBe('in 2–4 working days');
    expect(formatEta([1, 1])).toBe('in 1 working day');
  });
});
