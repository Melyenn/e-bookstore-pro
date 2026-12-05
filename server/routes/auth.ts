import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { AppError } from '../errors';
import { PendingSignup } from '../models/PendingSignup';
import { User } from '../models/User';
import { clearAuthCookie, readUser, setAuthCookie } from '../middleware/requireAuth';
import { sendOtpEmail } from '../services/email';
import { OTP_RESEND_COOLDOWN_SEC, OTP_TTL_SEC, checkOtp, generateOtp, hashOtp } from '../services/otp';
import { asyncHandler } from './asyncHandler';

export const authRouter = Router();

const emailField = z.string().trim().toLowerCase().email('Please enter a valid email address.').max(254);
const credentials = z.object({
  email: emailField,
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128, 'Password is too long.'),
});

/** POST /api/auth/signup/request-otp — also used for "Resend code". */
authRouter.post(
  '/signup/request-otp',
  asyncHandler(async (req, res) => {
    const { email, password } = credentials.parse(req.body);

    if (await User.exists({ email })) {
      throw new AppError(409, 'EMAIL_TAKEN', 'This email already has an account.');
    }

    const existing = await PendingSignup.findOne({ email }).lean();
    if (existing && existing.expiresAt > new Date()) {
      const elapsed = (Date.now() - existing.lastSentAt.getTime()) / 1000;
      if (elapsed < OTP_RESEND_COOLDOWN_SEC) {
        const retryAfterSec = Math.ceil(OTP_RESEND_COOLDOWN_SEC - elapsed);
        throw new AppError(429, 'OTP_COOLDOWN', `Please wait ${retryAfterSec} s before requesting a new code.`, {
          retryAfterSec,
        });
      }
    }

    const otp = generateOtp();
    const now = new Date();
    await PendingSignup.findOneAndUpdate(
      { email },
      {
        email,
        passwordHash: await bcrypt.hash(password, 10),
        otpHash: hashOtp(otp),
        attempts: 0,
        lastSentAt: now,
        expiresAt: new Date(now.getTime() + OTP_TTL_SEC * 1000),
      },
      { upsert: true },
    );

    try {
      await sendOtpEmail(email, otp);
    } catch (err) {
      // Don't leave a cooldown behind for an email that never went out.
      await PendingSignup.deleteOne({ email });
      throw err;
    }

    res.json({ expiresInSec: OTP_TTL_SEC, resendAfterSec: OTP_RESEND_COOLDOWN_SEC });
  }),
);

/** POST /api/auth/signup/verify-otp — creates the user on a correct code and logs them in. */
authRouter.post(
  '/signup/verify-otp',
  asyncHandler(async (req, res) => {
    const { email: addr, otp } = z
      .object({ email: emailField, otp: z.string().regex(/^\d{6}$/, 'The code has 6 digits.') })
      .parse(req.body);

    const pending = await PendingSignup.findOne({ email: addr });
    if (!pending) throw new AppError(410, 'OTP_EXPIRED', 'This code has expired. Please request a new one.');

    const result = checkOtp(pending, otp);
    if (!result.ok) {
      if (result.reason === 'expired') {
        await pending.deleteOne();
        throw new AppError(410, 'OTP_EXPIRED', 'This code has expired. Please request a new one.');
      }
      if (result.reason === 'too_many_attempts') {
        await pending.deleteOne();
        throw new AppError(429, 'OTP_TOO_MANY_ATTEMPTS', 'Too many incorrect attempts. Please request a new code.');
      }
      await PendingSignup.updateOne({ _id: pending._id }, { $inc: { attempts: 1 } });
      const left = result.attemptsLeft;
      throw new AppError(400, 'OTP_INVALID', `Incorrect code. ${left} ${left === 1 ? 'attempt' : 'attempts'} left.`, {
        attemptsLeft: left,
      });
    }

    let user;
    try {
      user = await User.create({ email: addr, passwordHash: pending.passwordHash });
    } catch (err) {
      if ((err as { code?: number }).code === 11000) {
        throw new AppError(409, 'EMAIL_TAKEN', 'This email already has an account.');
      }
      throw err;
    } finally {
      await pending.deleteOne();
    }

    const publicUser = { id: user._id.toString(), email: user.email };
    setAuthCookie(res, publicUser);
    res.status(201).json({ user: publicUser });
  }),
);

/** POST /api/auth/login — same message for unknown email and wrong password. */
authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = z.object({ email: emailField, password: z.string().min(1).max(128) }).parse(req.body);
    const user = await User.findOne({ email });
    const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !ok) throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    const publicUser = { id: user._id.toString(), email: user.email };
    setAuthCookie(res, publicUser);
    res.json({ user: publicUser });
  }),
);

authRouter.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.status(204).end();
});

authRouter.get('/me', (req, res) => {
  const user = readUser(req);
  if (!user) {
    res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Not logged in.' } });
    return;
  }
  res.json({ user });
});
