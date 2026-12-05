/**
 * Local-only payment simulator, used when no Stripe test keys are configured (never on Vercel:
 * the API refuses to start there without STRIPE_SECRET_KEY). It mirrors Stripe's test cards so
 * the demo script can be rehearsed offline. Card data stays in the browser.
 */
export type MockResult = { ok: true } | { ok: false; field?: 'number' | 'expiry' | 'cvc'; message: string };

export function luhnValid(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return digits.length >= 13 && sum % 10 === 0;
}

export function mockCharge(number: string, expiry: string, cvc: string, now = new Date()): MockResult {
  const digits = number.replace(/\s+/g, '');
  if (!/^\d{13,19}$/.test(digits) || !luhnValid(digits)) return { ok: false, field: 'number', message: 'Your card number is invalid.' };
  const m = expiry.replace(/\s+/g, '').match(/^(\d{2})\/(\d{2})$/);
  if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) return { ok: false, field: 'expiry', message: "Your card's expiration date is incomplete." };
  const endOfMonth = new Date(2000 + Number(m[2]), Number(m[1]), 1);
  if (endOfMonth <= now) return { ok: false, field: 'expiry', message: "Your card's expiration year is in the past." };
  if (!/^\d{3,4}$/.test(cvc)) return { ok: false, field: 'cvc', message: "Your card's security code is incomplete." };
  if (digits === '4000000000000002') return { ok: false, message: 'Your card was declined. Please try another card.' };
  if (digits === '4000000000009995') return { ok: false, message: 'Your card has insufficient funds. Please try another card.' };
  return { ok: true };
}

export const formatCardNumber = (v: string) =>
  v
    .replace(/\D/g, '')
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, '$1 ');

export const formatExpiry = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d;
};
