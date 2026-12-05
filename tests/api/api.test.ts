/**
 * API integration tests against a real MongoDB (a separate `_test` database).
 *   MONGODB_URI defaults to mongodb://localhost:27018/ebookstore_test (see `npm run db:up`).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';

process.env.MONGODB_URI = process.env.TEST_MONGODB_URI ?? 'mongodb://localhost:27018/ebookstore_test';
process.env.JWT_SECRET = 'test-secret-at-least-16-chars';
process.env.EMAIL_MODE = 'console';
process.env.STRIPE_SECRET_KEY = '';
delete process.env.VERCEL;
delete process.env.EMAIL_CONSOLE_FILE;

const { createApp } = await import('../../server/app');
const { seed } = await import('../../scripts/seed');
const { PendingSignup } = await import('../../server/models/PendingSignup');
const { User } = await import('../../server/models/User');
const emailService = await import('../../server/services/email');

const app = createApp();
let lastOtp = '';
vi.spyOn(emailService, 'sendOtpEmail').mockImplementation(async (_to, otp) => {
  lastOtp = otp;
});

beforeAll(async () => {
  await seed({ quiet: true });
});
afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
beforeEach(async () => {
  await PendingSignup.deleteMany({});
  await User.deleteMany({ email: /@test\.de$/ });
});

describe('catalog', () => {
  it('lists 20 genres with ≥ 3 books each', async () => {
    const res = await request(app).get('/api/genres').expect(200);
    expect(res.body.items).toHaveLength(20);
    for (const g of res.body.items) expect(res.body.counts[g]).toBeGreaterThanOrEqual(3);
  });

  it('paginates 12 per page, sorted by title', async () => {
    const p1 = await request(app).get('/api/books').expect(200);
    expect(p1.body.items).toHaveLength(12);
    expect(p1.body.total).toBeGreaterThanOrEqual(60);
    expect(p1.body.totalPages).toBe(Math.ceil(p1.body.total / 12));
    const p2 = await request(app).get('/api/books?page=2').expect(200);
    expect(p2.body.items[0].id).not.toBe(p1.body.items[0].id);
    const titles = p1.body.items.map((b: { title: string }) => b.title);
    expect([...titles].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))).toEqual(titles);
    const past = await request(app).get('/api/books?page=999').expect(200);
    expect(past.body.items).toEqual([]);
  });

  it('searches title or author, case-insensitively, combined with genre', async () => {
    const byTitle = await request(app).get('/api/books?q=hOBb').expect(200);
    expect(byTitle.body.items.map((b: { title: string }) => b.title)).toEqual(['The Hobbit']);
    const byAuthor = await request(app).get('/api/books?q=goethe').expect(200);
    expect(byAuthor.body.total).toBe(2);
    const both = await request(app).get('/api/books?q=goethe&genre=Travel').expect(200);
    expect(both.body.items.map((b: { title: string }) => b.title)).toEqual(['Italian Journey']);
    const none = await request(app).get('/api/books?q=dragonz').expect(200);
    expect(none.body.total).toBe(0);
    await request(app).get('/api/books?q=(').expect(200); // regex characters are escaped
  });

  it('rejects unknown genres and bad params', async () => {
    const res = await request(app).get('/api/books?genre=Cookbooks').expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    await request(app).get('/api/books?limit=100').expect(400);
  });
});

describe('sign-up with OTP', () => {
  const email = 'anna@test.de';
  const password = 'at-least-8-chars';

  it('creates the account only after a correct code; wrong codes count down', async () => {
    const r = await request(app).post('/api/auth/signup/request-otp').send({ email, password }).expect(200);
    expect(r.body).toEqual({ expiresInSec: 300, resendAfterSec: 60 });
    expect(JSON.stringify(r.body)).not.toContain(lastOtp); // the code never reaches the client
    expect(await User.exists({ email })).toBeNull();

    const wrong = lastOtp === '000000' ? '111111' : '000000';
    const bad = await request(app).post('/api/auth/signup/verify-otp').send({ email, otp: wrong }).expect(400);
    expect(bad.body.error).toMatchObject({ code: 'OTP_INVALID', details: { attemptsLeft: 4 } });

    const ok = await request(app).post('/api/auth/signup/verify-otp').send({ email, otp: lastOtp }).expect(201);
    expect(ok.body.user.email).toBe(email);
    expect(ok.headers['set-cookie'][0]).toMatch(/token=.+HttpOnly/);
    const user = await User.findOne({ email }).lean();
    expect(user!.passwordHash).toMatch(/^\$2[aby]\$10\$/); // bcrypt
    expect(await PendingSignup.exists({ email })).toBeNull();
  });

  it('enforces the resend cooldown', async () => {
    await request(app).post('/api/auth/signup/request-otp').send({ email, password }).expect(200);
    const again = await request(app).post('/api/auth/signup/request-otp').send({ email, password }).expect(429);
    expect(again.body.error.code).toBe('OTP_COOLDOWN');
  });

  it('requires a new code after 5 wrong attempts', async () => {
    await request(app).post('/api/auth/signup/request-otp').send({ email, password }).expect(200);
    const wrong = lastOtp === '000000' ? '111111' : '000000';
    for (let i = 0; i < 4; i++) await request(app).post('/api/auth/signup/verify-otp').send({ email, otp: wrong }).expect(400);
    const locked = await request(app).post('/api/auth/signup/verify-otp').send({ email, otp: wrong }).expect(429);
    expect(locked.body.error.code).toBe('OTP_TOO_MANY_ATTEMPTS');
    const after = await request(app).post('/api/auth/signup/verify-otp').send({ email, otp: lastOtp }).expect(410);
    expect(after.body.error.code).toBe('OTP_EXPIRED');
    expect(await User.exists({ email })).toBeNull();
  });

  it('rejects expired codes', async () => {
    await request(app).post('/api/auth/signup/request-otp').send({ email, password }).expect(200);
    await PendingSignup.updateOne({ email }, { expiresAt: new Date(Date.now() - 1000) });
    const res = await request(app).post('/api/auth/signup/verify-otp').send({ email, otp: lastOtp }).expect(410);
    expect(res.body.error.code).toBe('OTP_EXPIRED');
  });

  it('rejects already registered emails and short passwords', async () => {
    await User.create({ email, passwordHash: 'x' });
    const taken = await request(app).post('/api/auth/signup/request-otp').send({ email, password }).expect(409);
    expect(taken.body.error.code).toBe('EMAIL_TAKEN');
    await request(app).post('/api/auth/signup/request-otp').send({ email: 'new@test.de', password: 'short' }).expect(400);
  });
});

async function loggedInAgent() {
  const agent = request.agent(app);
  await request(app).post('/api/auth/signup/request-otp').send({ email: 'buyer@test.de', password: 'buyer-password' });
  await agent.post('/api/auth/signup/verify-otp').send({ email: 'buyer@test.de', otp: lastOtp }).expect(201);
  return agent;
}

describe('login, me, logout', () => {
  it('logs in, restores the session and logs out', async () => {
    const agent = await loggedInAgent();
    await agent.post('/api/auth/logout').send({}).expect(204);
    await agent.get('/api/auth/me').expect(401);
    const bad = await agent.post('/api/auth/login').send({ email: 'buyer@test.de', password: 'nope-nope' }).expect(401);
    expect(bad.body.error.code).toBe('INVALID_CREDENTIALS');
    const unknown = await agent.post('/api/auth/login').send({ email: 'ghost@test.de', password: 'nope-nope' }).expect(401);
    expect(unknown.body.error.message).toBe(bad.body.error.message);
    await agent.post('/api/auth/login').send({ email: 'BUYER@test.de', password: 'buyer-password' }).expect(200);
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user.email).toBe('buyer@test.de');
  });
});

describe('checkout', () => {
  it('requires login', async () => {
    await request(app).post('/api/checkout/payment-intent').send({ items: [{ bookId: 13, quantity: 1 }] }).expect(401);
  });

  it('prices on the server and ignores client prices', async () => {
    const agent = await loggedInAgent();
    const res = await agent
      .post('/api/checkout/payment-intent')
      .send({ items: [{ bookId: 13, quantity: 2, priceCents: 1 }, { bookId: 14, quantity: 1, amountCents: 1 }], amountCents: 5 })
      .expect(200);
    expect(res.body.amountCents).toBe(2 * 1299 + 1399);
    expect(res.body.currency).toBe('EUR');
    expect(res.body.lines).toHaveLength(2);
    expect(res.body.clientSecret).toBeTruthy();
  });

  it('validates the cart', async () => {
    const agent = await loggedInAgent();
    expect((await agent.post('/api/checkout/payment-intent').send({ items: [] }).expect(400)).body.error.code).toBe('CART_EMPTY');
    expect((await agent.post('/api/checkout/payment-intent').send({ items: [{ bookId: 13, quantity: 11 }] }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    const nf = await agent.post('/api/checkout/payment-intent').send({ items: [{ bookId: 9999, quantity: 1 }] }).expect(400);
    expect(nf.body.error).toMatchObject({ code: 'BOOK_NOT_FOUND', details: { bookIds: [9999] } });
    // duplicate lines can't sneak past the per-book limit
    await agent.post('/api/checkout/payment-intent').send({ items: [{ bookId: 13, quantity: 6 }, { bookId: 13, quantity: 6 }] }).expect(400);
  });

  it('rejects non-JSON POSTs (CSRF hardening)', async () => {
    await request(app).post('/api/auth/login').type('form').send('email=a@test.de&password=x').expect(415);
  });
});
