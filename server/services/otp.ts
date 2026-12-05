import { createHash, randomInt, timingSafeEqual } from 'node:crypto';

export const OTP_TTL_SEC = 5 * 60;
export const OTP_RESEND_COOLDOWN_SEC = 60;
export const OTP_MAX_ATTEMPTS = 5;

/** Cryptographically random 6-digit code, zero-padded. */
export function generateOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function hashOtp(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

export function otpMatches(code: string, hash: string): boolean {
  const a = Buffer.from(hashOtp(code), 'hex');
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export type OtpCheck =
  | { ok: true }
  | { ok: false; reason: 'expired' }
  | { ok: false; reason: 'invalid'; attemptsLeft: number }
  | { ok: false; reason: 'too_many_attempts' };

/** Pure verification rule, so it can be unit-tested without a database. */
export function checkOtp(
  pending: { otpHash: string; attempts: number; expiresAt: Date },
  code: string,
  now = new Date(),
): OtpCheck {
  if (pending.expiresAt.getTime() <= now.getTime()) return { ok: false, reason: 'expired' };
  if (pending.attempts >= OTP_MAX_ATTEMPTS) return { ok: false, reason: 'too_many_attempts' };
  if (otpMatches(code, pending.otpHash)) return { ok: true };
  const attemptsLeft = OTP_MAX_ATTEMPTS - (pending.attempts + 1);
  return attemptsLeft <= 0 ? { ok: false, reason: 'too_many_attempts' } : { ok: false, reason: 'invalid', attemptsLeft };
}
