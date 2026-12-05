import { describe, expect, it } from 'vitest';
import { OTP_MAX_ATTEMPTS, checkOtp, generateOtp, hashOtp } from '../../server/services/otp';

describe('OTP', () => {
  it('generates 6-digit codes', () => {
    for (let i = 0; i < 200; i++) expect(generateOtp()).toMatch(/^\d{6}$/);
  });

  const pending = (over: Partial<{ attempts: number; expiresAt: Date }> = {}) => ({
    otpHash: hashOtp('482913'),
    attempts: 0,
    expiresAt: new Date(Date.now() + 60_000),
    ...over,
  });

  it('accepts the right code', () => {
    expect(checkOtp(pending(), '482913')).toEqual({ ok: true });
  });

  it('rejects a wrong code and reports attempts left', () => {
    expect(checkOtp(pending({ attempts: 1 }), '000000')).toEqual({ ok: false, reason: 'invalid', attemptsLeft: OTP_MAX_ATTEMPTS - 2 });
  });

  it('rejects expired codes, even if correct', () => {
    expect(checkOtp(pending({ expiresAt: new Date(Date.now() - 1) }), '482913')).toEqual({ ok: false, reason: 'expired' });
  });

  it('locks after the maximum number of wrong attempts', () => {
    expect(checkOtp(pending({ attempts: OTP_MAX_ATTEMPTS - 1 }), '000000')).toEqual({ ok: false, reason: 'too_many_attempts' });
    expect(checkOtp(pending({ attempts: OTP_MAX_ATTEMPTS }), '482913')).toEqual({ ok: false, reason: 'too_many_attempts' });
  });
});
