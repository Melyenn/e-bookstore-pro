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
delete process.env.VERCEL;
delete process.env.EMAIL_CONSOLE_FILE;

const { createApp } = await import('../../server/app');
const { seed } = await import('../../scripts/seed');
const { PendingSignup } = await import('../../server/models/PendingSignup');
const { User } = await import('../../server/models/User');
const { Order } = await import('../../server/models/Order');
const emailService = await import('../../server/services/email');

const app = createApp();
/** A deliverable address, with a name that needs trimming. */
const ADDRESS = { fullName: '  Mary Nguyen ', phone: '0901234567', address: '123 Nguyen Hue, Quan 1, TP. Ho Chi Minh' };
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
  await Order.deleteMany({});
});

describe('catalog', () => {
  it('lists only genres that have books, with counts', async () => {
    const res = await request(app).get('/api/genres').expect(200);
    expect(res.body.items).toHaveLength(12);
    for (const g of res.body.items) expect(res.body.counts[g]).toBeGreaterThanOrEqual(1);
    expect(res.body.items).not.toContain('Poetry'); // no real books there yet
  });

  it('paginates 12 per page, sorted by title', async () => {
    const p1 = await request(app).get('/api/books').expect(200);
    expect(p1.body.items).toHaveLength(12);
    expect(p1.body.total).toBe(32);
    expect(p1.body.totalPages).toBe(Math.ceil(p1.body.total / 12));
    const p2 = await request(app).get('/api/books?page=2').expect(200);
    expect(p2.body.items[0].id).not.toBe(p1.body.items[0].id);
    const titles = p1.body.items.map((b: { title: string }) => b.title);
    expect([...titles].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))).toEqual(titles);
    const past = await request(app).get('/api/books?page=999').expect(200);
    expect(past.body.items).toEqual([]);
  });

  it('searches title or author, case-insensitively, combined with genre', async () => {
    const byTitle = await request(app).get('/api/books?q=fOURth').expect(200);
    expect(byTitle.body.items.map((b: { title: string }) => b.title)).toEqual(['Fourth Wing']);
    const byAuthor = await request(app).get('/api/books?q=yarros').expect(200);
    expect(byAuthor.body.total).toBe(3);
    const both = await request(app).get('/api/books?q=the&genre=History').expect(200);
    expect(both.body.items.map((b: { title: string }) => b.title)).toEqual(['The Wager']);
    const none = await request(app).get('/api/books?q=dragonz').expect(200);
    expect(none.body.total).toBe(0);
    await request(app).get('/api/books?q=(').expect(200); // regex characters are escaped
  });

  it('limits the search to title or author with `in`', async () => {
    const titles = (r: { body: { items: { title: string }[] } }) => r.body.items.map((b) => b.title);
    // "Henry" appears only in an author name (Emily Henry), never in a title.
    expect((await request(app).get('/api/books?q=henry&in=title').expect(200)).body.total).toBe(0);
    expect(titles(await request(app).get('/api/books?q=henry&in=author').expect(200))).toEqual(['Funny Story', 'Great Big Beautiful Life']);
    // "James" is both a title (Percival Everett) and an author (James Clear).
    expect(titles(await request(app).get('/api/books?q=james&in=title').expect(200))).toEqual(['James']);
    expect(titles(await request(app).get('/api/books?q=james&in=author').expect(200))).toEqual(['Atomic Habits']);
    await request(app).get('/api/books?q=x&in=isbn').expect(400);
  });

  it('matches any of several genres', async () => {
    const one = await request(app).get('/api/books?genre=Fantasy').expect(200);
    const two = await request(app).get('/api/books?genre=Fantasy,Horror&limit=24').expect(200);
    const horror = await request(app).get('/api/books?genre=Horror').expect(200);
    expect(two.body.total).toBe(one.body.total + horror.body.total);
    expect(new Set(two.body.items.map((b: { category: string }) => b.category))).toEqual(new Set(['Fantasy', 'Horror']));
    await request(app).get('/api/books?genre=Fantasy,Cookbooks').expect(400);
  });

  it('filters by publication year, price, rating and bestseller; sorts', async () => {
    const old = await request(app).get('/api/books?yearTo=2019&limit=24').expect(200);
    expect(old.body.items.map((b: { title: string }) => b.title)).toEqual(['A Court of Thorns and Roses', 'Atomic Habits', 'Red Rising', 'The Hunger Games', 'The Silent Patient']);
    const span = await request(app).get('/api/books?yearFrom=2025&yearTo=2025&limit=24').expect(200);
    for (const b of span.body.items) expect(b.publishedYear).toBe(2025);

    const cheap = await request(app).get('/api/books?priceMax=9.99&limit=24').expect(200);
    for (const b of cheap.body.items) expect(b.priceCents).toBeLessThanOrEqual(999);
    const mid = await request(app).get('/api/books?priceMin=10&priceMax=15&limit=24').expect(200);
    for (const b of mid.body.items) expect(b.priceCents).toBeGreaterThanOrEqual(1000);

    const rated = await request(app).get('/api/books?minRating=4.5&limit=24').expect(200);
    for (const b of rated.body.items) expect(b.rating).toBeGreaterThanOrEqual(4.5);
    const best = await request(app).get('/api/books?bestseller=true&limit=24').expect(200);
    expect(best.body.total).toBe(12); // Goodreads' overall top 12
    for (const b of best.body.items) expect(b.bestseller).toBe(true);

    const byPrice = await request(app).get('/api/books?sort=price_desc').expect(200);
    const prices = byPrice.body.items.map((b: { priceCents: number }) => b.priceCents);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
    const newest = await request(app).get('/api/books?sort=year_desc').expect(200);
    const years = newest.body.items.map((b: { publishedYear: number }) => b.publishedYear);
    expect(years).toEqual([...years].sort((a, b) => b - a));
    const popular = await request(app).get('/api/books?sort=popular&limit=3').expect(200);
    expect(popular.body.items.map((b: { title: string }) => b.title)).toEqual(['Onyx Storm', 'Sunrise on the Reaping', 'Fourth Wing']);

    await request(app).get('/api/books?yearFrom=2000&yearTo=1900').expect(400);
    await request(app).get('/api/books?priceMin=20&priceMax=5').expect(400);
    await request(app).get('/api/books?minRating=9').expect(400);
    await request(app).get('/api/books?sort=random').expect(400);
  });

  it('returns one book with description, other books by the author and related books', async () => {
    const res = await request(app).get('/api/books/74').expect(200); // Fourth Wing
    expect(res.body.book).toMatchObject({
      id: 74,
      title: 'Fourth Wing',
      author: 'Rebecca Yarros',
      category: 'Fantasy',
      publishedDate: '2023-05-02',
      publisher: 'Entangled: Red Tower Books',
      goodreadsList: 'Overall',
      goodreadsRank: 3,
      coverImage: '/covers/74-fourth-wing.jpg',
    });
    expect(res.body.book.description.length).toBeGreaterThan(20);
    expect(res.body.book.previewIsbns.length).toBeGreaterThan(0);
    for (const isbn of res.body.book.previewIsbns) expect(isbn).toMatch(/^97[89]\d{10}$/);
    expect(res.body.byAuthor.map((b: { title: string }) => b.title)).toEqual(['Onyx Storm', 'Iron Flame']);
    expect(res.body.related.length).toBeGreaterThan(0);
    for (const b of res.body.related) {
      expect(b.category).toBe('Fantasy');
      expect(b.author).not.toBe('Rebecca Yarros');
      expect(b.description).toBeUndefined(); // list shape only
      expect(b.previewIsbns).toBeUndefined();
    }
    const missing = await request(app).get('/api/books/9999').expect(404);
    expect(missing.body.error.code).toBe('BOOK_NOT_FOUND');
    await request(app).get('/api/books/abc').expect(400);
    // List responses stay lean.
    const list = await request(app).get('/api/books?limit=1').expect(200);
    expect(list.body.items[0].description).toBeUndefined();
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
    await request(app).post('/api/checkout/quote').send({ items: [{ bookId: 74, quantity: 1 }] }).expect(401);
  });

  it('prices on the server and ignores client prices', async () => {
    const agent = await loggedInAgent();
    const res = await agent
      .post('/api/checkout/quote')
      .send({ items: [{ bookId: 74, quantity: 2, priceCents: 1 }, { bookId: 72, quantity: 1, amountCents: 1 }], amountCents: 5 })
      .expect(200);
    expect(res.body.amountCents).toBe(2 * 1299 + 1499);
    expect(res.body.currency).toBe('EUR');
    expect(res.body.lines).toHaveLength(2);
    expect(res.body).not.toHaveProperty('clientSecret'); // no payment provider
    // Over 20 €: standard delivery is free, so the total is the books alone. No tax is added.
    expect(res.body.itemsCents).toBe(4097);
    expect(res.body.shipping).toMatchObject({ method: 'standard', cents: 0, fullCents: 299, freeApplied: true });
    expect(res.body).not.toHaveProperty('vatCents');
    expect(res.body.shippingOptions.map((o: { method: string }) => o.method)).toEqual(['standard', 'express']);
  });

  it('charges delivery below the free threshold, per method', async () => {
    const agent = await loggedInAgent();
    const quote = (shippingMethod?: string) =>
      agent.post('/api/checkout/quote').send({ items: [{ bookId: 99, quantity: 1 }], shippingMethod }).expect(200);

    // 9,99 €: under 20 €, so standard delivery is charged.
    const standard = (await quote()).body;
    expect(standard.shipping).toMatchObject({ method: 'standard', cents: 299, freeApplied: false, freeFromCents: 2000, etaDays: [2, 4] });
    expect(standard.amountCents).toBe(999 + 299);

    const express = (await quote('express')).body;
    expect(express.shipping).toMatchObject({ method: 'express', cents: 599, freeFromCents: null });
    expect(express.amountCents).toBe(999 + 599);

    // An unknown delivery option is refused rather than guessed at.
    await agent.post('/api/checkout/quote').send({ items: [{ bookId: 99, quantity: 1 }], shippingMethod: 'drone' }).expect(400);
  });

  it('validates the cart', async () => {
    const agent = await loggedInAgent();
    expect((await agent.post('/api/checkout/quote').send({ items: [] }).expect(400)).body.error.code).toBe('CART_EMPTY');
    expect((await agent.post('/api/checkout/quote').send({ items: [{ bookId: 74, quantity: 11 }] }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    const nf = await agent.post('/api/checkout/quote').send({ items: [{ bookId: 9999, quantity: 1 }] }).expect(400);
    expect(nf.body.error).toMatchObject({ code: 'BOOK_NOT_FOUND', details: { bookIds: [9999] } });
    // duplicate lines can't sneak past the per-book limit
    await agent.post('/api/checkout/quote').send({ items: [{ bookId: 74, quantity: 6 }, { bookId: 74, quantity: 6 }] }).expect(400);
  });

  it('rejects non-JSON POSTs (CSRF hardening)', async () => {
    await request(app).post('/api/auth/login').type('form').send('email=a@test.de&password=x').expect(415);
  });
});

describe('orders', () => {
  it('requires login', async () => {
    await request(app).get('/api/orders').expect(401);
    await request(app).post('/api/orders').send({ items: [{ bookId: 74, quantity: 1 }], shippingMethod: 'standard', address: ADDRESS }).expect(401);
  });

  it('places an order priced by the server and lists only the reader’s own orders, newest first', async () => {
    const agent = await loggedInAgent();
    expect((await agent.get('/api/orders').expect(200)).body.items).toEqual([]);

    const quote = (await agent.post('/api/checkout/quote').send({ items: [{ bookId: 74, quantity: 2 }] }).expect(200)).body;
    // A price sent by the client is ignored.
    const first = await agent
      .post('/api/orders')
      .send({ items: [{ bookId: 74, quantity: 2, unitPriceCents: 1 }], shippingMethod: 'standard', address: ADDRESS })
      .expect(201);
    expect(first.body.order).toMatchObject({
      amountCents: quote.amountCents,
      itemsCents: quote.itemsCents,
      shippingCents: quote.shipping.cents,
      shippingMethod: 'standard',
      currency: 'EUR',
      lines: quote.lines,
      // The address is frozen onto the order, trimmed.
      shippingAddress: { ...ADDRESS, fullName: 'Mary Nguyen' },
    });
    expect(first.body.order.reference).toMatch(/^EB-[A-Z0-9]{8}$/);
    const second = await agent
      .post('/api/orders')
      .send({ items: [{ bookId: 75, quantity: 1 }], shippingMethod: 'express', address: ADDRESS })
      .expect(201);
    // One cheap book by express: delivery is charged and frozen too.
    expect(second.body.order).toMatchObject({ itemsCents: 1299, shippingMethod: 'express', shippingCents: 599, amountCents: 1299 + 599 });

    const mine = (await agent.get('/api/orders').expect(200)).body.items;
    expect(mine.map((o: { reference: string }) => o.reference)).toEqual([second.body.order.reference, first.body.order.reference]);

    // Another reader sees none of them.
    await agent.post('/api/auth/logout').send({}).expect(204);
    const other = request.agent(app);
    await request(app).post('/api/auth/signup/request-otp').send({ email: 'other@test.de', password: 'other-password' });
    await other.post('/api/auth/signup/verify-otp').send({ email: 'other@test.de', otp: lastOtp }).expect(201);
    expect((await other.get('/api/orders').expect(200)).body.items).toEqual([]);
  });

  it('refuses empty carts and unknown books like the quote does', async () => {
    const agent = await loggedInAgent();
    expect((await agent.post('/api/orders').send({ items: [] }).expect(400)).body.error.code).toBe('CART_EMPTY');
    expect((await agent.post('/api/orders').send({ items: [{ bookId: 9999, quantity: 1 }] }).expect(400)).body.error.code).toBe('BOOK_NOT_FOUND');
  });

  it('still returns orders placed before the shop delivered anything', async () => {
    const agent = await loggedInAgent();
    const me = (await agent.get('/api/auth/me').expect(200)).body.user;
    // An order document in the old shape: no address, no delivery, no VAT.
    await Order.collection.insertOne({
      reference: 'EB-LEGACY01',
      userId: me.id,
      lines: [{ bookId: 74, title: 'Fourth Wing', author: 'Rebecca Yarros', category: 'Fantasy', coverImage: null, unitPriceCents: 1299, quantity: 1 }],
      amountCents: 1299,
      currency: 'EUR',
      createdAt: new Date(),
    });
    // And one from when the address was a set of separate inputs.
    await Order.collection.insertOne({
      reference: 'EB-LEGACY02',
      userId: me.id,
      lines: [{ bookId: 74, title: 'Fourth Wing', author: 'Rebecca Yarros', category: 'Fantasy', coverImage: null, unitPriceCents: 1299, quantity: 1 }],
      itemsCents: 1299,
      shippingMethod: 'standard',
      shippingCents: 299,
      shippingAddress: { fullName: 'Anna Fischer', street: 'Buchstraße 12', extra: '', postalCode: '10115', city: 'Berlin', country: 'DE' },
      vatRate: 0.07,
      vatCents: 105,
      amountCents: 1598,
      currency: 'EUR',
      createdAt: new Date(Date.now() + 1000),
    });

    const [folded, order] = (await agent.get('/api/orders').expect(200)).body.items;
    // The separate fields are folded into the one address line, keeping the phone empty.
    expect(folded.shippingAddress).toEqual({ fullName: 'Anna Fischer', phone: '', address: 'Buchstraße 12, 10115 Berlin, DE' });
    expect(order).toMatchObject({
      reference: 'EB-LEGACY01',
      amountCents: 1299,
      itemsCents: 1299, // nothing was charged for delivery back then
      shippingCents: 0,
      shippingMethod: null,
      shippingAddress: null,
    });
    // Amounts an old order carried that checkout no longer works with are simply not returned.
    expect(order).not.toHaveProperty('vatCents');
  });

  it('refuses an order without a deliverable address', async () => {
    const agent = await loggedInAgent();
    const items = [{ bookId: 74, quantity: 1 }];
    // No address at all.
    expect((await agent.post('/api/orders').send({ items }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    // Anything but digits in the phone field, and the failing field is named.
    const bad = await agent.post('/api/orders').send({ items, address: { ...ADDRESS, phone: '+84 90 123 4567' } }).expect(400);
    expect(bad.body.error.details.issues).toEqual(
      expect.arrayContaining([{ path: 'address.phone', message: 'A phone number is 8 to 15 digits, e.g. 0123456789.' }]),
    );
    // The address itself is free text, but it cannot be empty.
    await agent.post('/api/orders').send({ items, address: { ...ADDRESS, address: '   ' } }).expect(400);
    expect(await Order.countDocuments()).toBe(0);
  });
});

describe('ratings', () => {
  it('lets a logged-in reader rate a book once (again = change); the average comes only from readers', async () => {
    await request(app).put('/api/books/74/rating').send({ stars: 5 }).expect(401);

    const before = (await request(app).get('/api/books/74').expect(200)).body;
    expect(before.myRating).toBeNull();

    const agent = await loggedInAgent();
    const first = await agent.put('/api/books/74/rating').send({ stars: 5 }).expect(200);
    expect(first.body).toMatchObject({ myRating: 5, ratingCount: before.book.ratingCount + 1 });

    const again = await agent.put('/api/books/74/rating').send({ stars: 1 }).expect(200);
    expect(again.body).toMatchObject({ myRating: 1, ratingCount: before.book.ratingCount + 1 }); // replaced, not added

    const mine = (await agent.get('/api/books/74').expect(200)).body;
    expect(mine.myRating).toBe(1);
    expect(mine.book.ratingCount).toBe(before.book.ratingCount + 1);
    // Only readers' ratings count: one reader, 1 star.
    expect(before.book.ratingCount).toBe(0);
    expect(mine.book.rating).toBe(1);

    // Guests still see no personal rating, and the response is never shared-cached.
    const guest = await request(app).get('/api/books/74').expect(200);
    expect(guest.body.myRating).toBeNull();
    expect(guest.headers['cache-control']).toContain('private');

    await agent.put('/api/books/74/rating').send({ stars: 6 }).expect(400);
    await agent.put('/api/books/74/rating').send({ stars: 2.5 }).expect(400);
    await agent.put('/api/books/9999/rating').send({ stars: 3 }).expect(404);
  });
});
