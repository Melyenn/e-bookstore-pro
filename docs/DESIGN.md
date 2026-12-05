# E-Bookstore Pro — POC Technical Design

**Based on:** `REQUIREMENTS.md` v3
**Guiding principle:** the simplest thing that runs the demo scenario end to end on one Vercel URL and shows good frontend craft. Anything that doesn't serve the demo is left out.

> **Change, 2026-12-05 — Stripe removed.** There is no payment provider any more. Checkout shows a
> demo card form (`4242 4242 4242 4242` succeeds, `4000 0000 0000 0002` is declined) that runs in the
> browser; no card data leaves it and no money moves. The server still prices the order from the
> database via `POST /api/checkout/quote` (formerly `/checkout/payment-intent`, now without a client
> secret). `STRIPE_SECRET_KEY`, `VITE_STRIPE_PUBLISHABLE_KEY`, `server/services/stripe.ts` and the
> `stripe` / `@stripe/*` packages are gone. Sections below that still describe Stripe are historical.
>
> **Change, 2026-12-05 — real books only.** The hand-written mock catalog (71 books) was removed.
> `data/books.json` now holds 32 real books from Goodreads' "Most Read Books of 2025" article: the
> overall top 12 (ids 72–83, `goodreads_list: "Overall"`) and 20 from its per-genre lists (ids 84–103).
> Title, author, first-publication date, publisher, Goodreads list/rank and English-edition cover
> (Open Library, served from `public/covers/`) are real; descriptions are our own summaries; price is the
> store's. There are no mock ratings or sales: ratings come only from readers (`PUT /api/books/:id/rating`),
> "Popular" follows the Goodreads lists (`popularityRank`), and "Bestseller" = the overall top 12.
> `GET /api/genres` lists only genres that have books. `npm run seed` deletes any book not in the file.
> **Buy now** opens `/checkout?buy=<id>`: a checkout for that one book; the cart is neither charged nor changed.

---

## 1. Architecture Overview

One repository, one Vercel project, one domain.

```mermaid
flowchart LR
    B["Browser<br/>React SPA"] -- "/ (static)" --> V["Vercel CDN"]
    B -- "/api/* (JSON, cookie)" --> F["Vercel Function<br/>Express app"]
    B -- "card data" --> S["Stripe<br/>(test mode)"]
    F --> M[("MongoDB Atlas<br/>M0 free tier")]
    F --> S
    F --> E["Gmail SMTP (Nodemailer)"]
```

- **Frontend:** a Vite-built React single-page app served as static files by Vercel's CDN.
- **Backend:** one Express app exported as **one** Vercel Serverless Function that handles every `/api/*` route.
- **Database:** MongoDB Atlas free tier with three collections.
- **Third parties:** Gmail SMTP (Nodemailer) for OTP emails. No payment provider (demo checkout).
- **Same origin:** the SPA and API share a domain, so there is no CORS setup and the httpOnly auth cookie just works.

---

## 2. Tech Stack

| Layer | Choice | Why | Rejected alternative |
|---|---|---|---|
| Language | **TypeScript** (frontend and API) | Interviewers for frontend roles expect it; catches contract mistakes early | Plain JS: slightly faster to write, weaker in an interview |
| Build | **Vite** | Fast dev server, first-class Vercel preset | Next.js: would solve hosting neatly but replaces the required Express backend and adds concepts (RSC, server actions) the POC doesn't need |
| UI | **React** + **React Router** | Required stack; Router covers protected routes and `returnTo` redirects | — |
| Server state | **TanStack Query** | Loading, error, caching and "keep previous page while loading" come for free, which matters for the empty/loading/error criteria | Hand-written `useEffect` fetching: less code to install, more code to write and get right |
| Client state | **React Context + `useReducer`** (auth, cart) | Two small pieces of state; no library needed | Redux/Zustand: overkill for two contexts |
| Styling | **Tailwind CSS** | Fastest way to a custom, responsive look | MUI/Chakra: faster forms but a generic look and heavier bundle |
| Payments UI | **@stripe/react-stripe-js** (Payment Element, card only) | Stripe-hosted fields; card data never touches our server | Raw Stripe.js: more wiring |
| API | **Express** | Required stack; trivial to wrap as one Vercel function | Separate host (Render/Railway): second URL, CORS, cold-start on free tier |
| DB access | **Mongoose** | Schemas and indexes in a few lines | Native driver: no schema, more boilerplate |
| Validation | **zod** (API request bodies and query) | One line per field, typed results | Manual checks |
| Auth | **jsonwebtoken** + **bcryptjs** | Stateless JWT fits serverless; `bcryptjs` is pure JS, so no native build problems on Vercel | `bcrypt` (native), session store |
| Email | **Gmail SMTP via Nodemailer** | Two settings (address + App Password), email text kept in code | EmailJS REST API (replaced 2026-12-05: more setup, template lives on their site) |
| Tests | **Vitest**, pure logic only (cart reducer, price formatting, OTP check) | Cheap, fast, gives something to show | E2E (Playwright): valuable but not worth the time for this POC |

---

## 3. Project Structure

A single `package.json` at the root. No monorepo tooling.

```
ebookstore/
├── api/
│   └── index.ts              # Vercel entry: `export default app` from server/app
├── server/
│   ├── app.ts                # Express app: JSON parser, cookies, routes, error handler
│   ├── dev.ts                # Local only: app.listen(3001)
│   ├── env.ts                # Reads and validates env vars with zod (fails fast)
│   ├── db.ts                 # Cached Mongoose connection (reused across invocations)
│   ├── constants/genres.ts   # The 20 genres: single source of truth
│   ├── models/
│   │   ├── Book.ts
│   │   ├── User.ts
│   │   └── PendingSignup.ts
│   ├── routes/
│   │   ├── books.ts          # GET /books, GET /genres
│   │   ├── auth.ts           # signup OTP, login, logout, me
│   │   └── checkout.ts       # POST /checkout/payment-intent
│   ├── middleware/
│   │   ├── requireAuth.ts    # Reads JWT cookie → req.user
│   │   └── errorHandler.ts   # Maps errors to { error: { code, message } }
│   └── services/
│       ├── otp.ts            # generate, hash, verify
│       ├── email.ts          # Gmail SMTP (Nodemailer), or console log in local mode
│       └── stripe.ts         # Stripe client
├── src/                      # React app
│   ├── main.tsx
│   ├── App.tsx               # Providers + routes
│   ├── api/                  # Typed fetch wrappers: client.ts, books.ts, auth.ts, checkout.ts
│   ├── features/
│   │   ├── catalog/          # CatalogPage, SearchBar, GenreChips, BookGrid, BookCard, BookCover, Pagination
│   │   ├── auth/             # AuthContext, LoginPage, SignupPage, OtpForm, RequireAuth
│   │   ├── cart/             # CartContext, cartReducer, CartPage, CartLine
│   │   └── checkout/         # CheckoutPage, PaymentForm, SuccessPage
│   ├── components/           # Header, Button, Input, Skeleton, EmptyState, ErrorState
│   └── lib/                  # formatPrice.ts, storage.ts, pendingAdd.ts
├── data/books.json           # Hand-written catalog (60–80 books)
├── scripts/seed.ts           # Upserts books (+ optional demo user) into Atlas
├── index.html
├── vite.config.ts            # Dev proxy: /api → http://localhost:3001
├── vercel.json               # Rewrites (see below)
├── tsconfig.json
├── .env.example
└── package.json
```

**`vercel.json`**

```json
{
  "rewrites": [
    { "source": "/api/(.*)", "destination": "/api" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

The first rule sends every API path to the single Express function; the second makes client-side routes like `/cart` survive a page refresh.

**Scripts:** `dev` (Vite + `tsx watch server/dev.ts` together), `build` (Vite), `seed`, `test`. Run `vercel dev` once in a while as a production-like smoke test.

**Frontend routes**

| Path | Page | Access |
|---|---|---|
| `/` | Catalog (search, genre and page live in the URL: `?q=&genre=&page=`) | Public |
| `/login` | Login (`?returnTo=`) | Public |
| `/signup` | Sign-up → OTP step (`?returnTo=`) | Public |
| `/cart` | Cart | Logged in |
| `/checkout` | Payment | Logged in |
| `/checkout/success` | Success | Logged in |

Keeping search state in the URL means the back button, refresh and shared links all work, and it is a small detail interviewers notice.

---

## 4. Data Model

### 4.1 `books`

| Field | Type | Notes |
|---|---|---|
| `id` | number | Public ID from the seed file; unique index. Used by the cart and checkout |
| `title` | string | |
| `author` | string | |
| `category` | string | One of the 20 genres; index |
| `priceCents` | integer | e.g. `1499` = 14,99 € |
| `currency` | `"EUR"` | Constant for the POC |
| `coverImage` | string \| null | Optional; when null, the UI renders a generated cover |

> **Deviation from REQUIREMENTS 5.4:** price is stored as integer cents (`priceCents`) instead of `price: 22.00`. Floats cause rounding errors in totals, and Stripe expects cents anyway. The seed file can still be written in euros and converted by the seed script.

### 4.2 `users`

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `email` | string | Lowercased, trimmed; unique index |
| `passwordHash` | string | bcryptjs, cost 10 |
| `createdAt` | Date | |

### 4.3 `pendingSignups`

Holds a sign-up between "Send OTP" and a correct code. A user record is only created once the email is verified, so `users` never contains unverified accounts.

| Field | Type | Notes |
|---|---|---|
| `email` | string | Unique index |
| `passwordHash` | string | Hashed at request time, so the plain password is never stored |
| `otpHash` | string | SHA-256 of the 6-digit code |
| `attempts` | number | Wrong guesses so far; max 5 |
| `lastSentAt` | Date | For the 60-second resend cooldown |
| `expiresAt` | Date | Now + 5 min; **TTL index** removes the document automatically |

The TTL cleanup runs about once a minute, so the code also checks `expiresAt` itself.

### 4.4 Not stored

- **Cart:** lives in the browser (`localStorage` key `cart:<userId>`).
- **Orders:** none. The Stripe test dashboard is the payment record.

---

## 5. API Contracts

**Conventions**
- Base path `/api`, JSON in and out.
- Auth: `token` cookie (httpOnly, Secure, SameSite=Lax, 7 days) containing a JWT with `{ sub: userId, email }`.
- Errors always look like this:

```json
{ "error": { "code": "OTP_INVALID", "message": "The code is incorrect.", "details": { "attemptsLeft": 3 } } }
```

### 5.1 Catalog (public)

**`GET /api/genres`**

```json
200 { "items": ["Literary Fiction", "Classics", "Science Fiction", "..."] }
```

**`GET /api/books?q=&in=&genre=&yearFrom=&yearTo=&priceMin=&priceMax=&minRating=&bestseller=&sort=&page=1&limit=12`**

| Param | Rules |
|---|---|
| `q` | Optional, max 100 chars; case-insensitive partial match |
| `in` | `all` (default: title **or** author), `title` or `author` — where `q` is matched |
| `genre` | Optional; one genre or several comma-separated (`Fantasy,Horror` = either). Each must be one of the 20 genres, otherwise `400 VALIDATION_ERROR` |
| `yearFrom`, `yearTo` | Optional whole years, inclusive; `yearFrom > yearTo` → 400 |
| `priceMin`, `priceMax` | Optional euros, inclusive; `priceMin > priceMax` → 400 |
| `minRating` | Optional 0–5; only books rated at least this |
| `bestseller` | `true` → only bestsellers (≥ 600 copies sold in 30 days) |
| `sort` | `title` (API default), `popular`, `rating`, `price_asc`, `price_desc`, `year_desc`, `year_asc`. The catalog UI offers Popular (its default), Top rated, Newest and Price ↑/↓ |
| `page` | Integer ≥ 1, default 1 |
| `limit` | Integer 1–24, default 12 (the catalog offers 5, 10, 15 or 20 per page, default 10) |

```json
200 {
  "items": [
    { "id": 68, "title": "Faust", "author": "Johann Wolfgang von Goethe", "category": "German Literature",
      "publishedYear": 1808, "rating": 4.5, "ratingCount": 4092, "bestseller": false,
      "priceCents": 999, "currency": "EUR", "coverImage": null }
  ],
  "page": 1, "limit": 12, "total": 4, "totalPages": 1
}
```

A page past the end returns an empty `items` array, not an error.

**`GET /api/books/:id`** — the book page.

```json
200 {
  "book": { "id": 13, "title": "The Hobbit", "...": "list fields", "description": "Bilbo Baggins, a comfortable hobbit, …" },
  "byAuthor": [ "…other books by the same author (list shape)…" ],
  "related":  [ "…up to 4 popular books in the same genre, other authors…" ]
}
404 { "error": { "code": "BOOK_NOT_FOUND", "message": "We could not find that book." } }
```

**`PUT /api/books/:id/rating`** `{ "stars": 1–5 }` (login required) — one rating per reader and book; rating
again replaces it. Ratings live in the `ratings` collection (unique `bookId + userId`). A book's shown
`rating`/`ratingCount` = the imported baseline from the seed file (`ratingBaseAvg` × `ratingBaseCount`, mock
data) combined with readers' ratings, rounded to one decimal (`server/services/ratings.ts`). `GET /api/books/:id`
also returns `myRating` for the logged-in reader and is therefore sent with `Cache-Control: private, no-cache`.

The SPA route is `/books/:id-:slug` (e.g. `/books/13-the-hobbit`); only the leading id is read, and a
bare or outdated slug redirects to the canonical one. List responses do not include `description`. `rating`, `ratingCount` and sales
figures in `data/books.json` are mock data for the POC.

### 5.2 Authentication

**`POST /api/auth/signup/request-otp`** (also used for "Resend code")

```json
Request  { "email": "anna@example.de", "password": "at-least-8-chars" }
200      { "expiresInSec": 300, "resendAfterSec": 60 }
```

| Error | When |
|---|---|
| `400 VALIDATION_ERROR` | Bad email, password shorter than 8 |
| `409 EMAIL_TAKEN` | Email already has an account |
| `429 OTP_COOLDOWN` | Asked again within 60 s (`details.retryAfterSec`) |
| `502 EMAIL_SEND_FAILED` | Gmail SMTP send failed |

Effect: creates or replaces the `pendingSignups` document (new code, attempts reset), then sends the email.

**`POST /api/auth/signup/verify-otp`**

```json
Request  { "email": "anna@example.de", "otp": "482913" }
201      { "user": { "id": "665f…", "email": "anna@example.de" } }   + Set-Cookie: token=…
```

| Error | When |
|---|---|
| `400 OTP_INVALID` | Wrong code (`details.attemptsLeft`) |
| `410 OTP_EXPIRED` | No pending sign-up or past `expiresAt` |
| `429 OTP_TOO_MANY_ATTEMPTS` | 5 wrong codes; pending sign-up deleted, user must request a new code |

Effect: creates the user, deletes the pending sign-up, sets the cookie.

**`POST /api/auth/login`**

```json
Request  { "email": "anna@example.de", "password": "…" }
200      { "user": { "id": "665f…", "email": "anna@example.de" } }   + Set-Cookie
401      INVALID_CREDENTIALS   (same message for unknown email and wrong password)
```

**`POST /api/auth/logout`** → `204`, clears the cookie.

**`GET /api/auth/me`** → `200 { "user": { … } }` or `401 UNAUTHENTICATED`. The SPA calls this on load to restore the session.

### 5.3 Checkout (login required)

**`POST /api/checkout/payment-intent`**

```json
Request {
  "items": [ { "bookId": 12, "quantity": 2 }, { "bookId": 40, "quantity": 1 } ]
}
200 {
  "clientSecret": "pi_…_secret_…",
  "amountCents": 4097,
  "currency": "EUR",
  "lines": [
    { "bookId": 12, "title": "Faust", "unitPriceCents": 1299, "quantity": 2 },
    { "bookId": 40, "title": "…", "unitPriceCents": 1499, "quantity": 1 }
  ]
}
```

| Error | When |
|---|---|
| `400 CART_EMPTY` | No items |
| `400 VALIDATION_ERROR` | Quantity outside 1–10, more than 20 lines |
| `400 BOOK_NOT_FOUND` | Unknown `bookId` (`details.bookIds`) |
| `401 UNAUTHENTICATED` | No valid cookie |

Prices come only from the database. The client sends IDs and quantities; anything else is ignored. The PaymentIntent is created with `currency: "eur"`, `payment_method_types: ["card"]` and `metadata: { userId }`.

---

## 6. Data Flows

### 6.1 Browse, search and filter (guest)

1. `CatalogPage` reads `q`, `genre` and `page` from the URL.
2. TanStack Query calls `GET /api/books` with those params. The search box is debounced by 300 ms.
3. While loading: skeleton cards (or the previous page stays visible while the next one loads). On error: `ErrorState` with a **Retry** button. On zero results: `EmptyState`.
4. Changing the search or genre writes to the URL and resets `page` to 1.

### 6.2 Guest clicks "Add to cart"

```mermaid
sequenceDiagram
    participant U as User
    participant SPA
    participant API
    U->>SPA: Click "Add to cart" (book 12), not logged in
    SPA->>SPA: sessionStorage.pendingAdd = 12
    SPA->>U: Redirect to /signup?returnTo=/?genre=Fantasy
    Note over U,API: Sign-up with OTP (6.3) or login
    API-->>SPA: 201/200 + auth cookie
    SPA->>SPA: AuthContext sets user
    SPA->>SPA: CartContext sees pendingAdd → adds book 12, clears pendingAdd
    SPA->>U: Navigate to returnTo, toast "Added to cart"
```

`sessionStorage` survives the trip to the email inbox in another tab, as long as the code is entered back in the original tab. `returnTo` is only accepted if it starts with `/`, to prevent open redirects.

### 6.3 Sign-up with email OTP

```mermaid
sequenceDiagram
    participant SPA
    participant API
    participant DB as MongoDB
    participant EJ as Gmail SMTP
    SPA->>API: POST /auth/signup/request-otp {email, password}
    API->>DB: users has email? → 409
    API->>API: code = random 6 digits, hash code, hash password
    API->>DB: upsert pendingSignups (expiresAt = now+5m)
    API->>EJ: POST /api/v1.0/email/send {to_email, otp}
    API-->>SPA: 200 {expiresInSec, resendAfterSec}
    SPA->>SPA: Show OTP step with countdown
    SPA->>API: POST /auth/signup/verify-otp {email, otp}
    API->>DB: load pending, check expiry and attempts, compare hash
    API->>DB: create user, delete pending
    API-->>SPA: 201 {user} + Set-Cookie
```

The code is generated with `crypto.randomInt`, so it is never predictable and never sent to the browser.

### 6.4 Checkout

```mermaid
sequenceDiagram
    participant SPA
    participant API
    participant DB as MongoDB
    participant ST as Stripe
    SPA->>API: POST /checkout/payment-intent {items}
    API->>DB: find books by id
    API->>API: amount = Σ priceCents × qty
    API->>ST: paymentIntents.create(amount, eur, card)
    API-->>SPA: {clientSecret, amountCents, lines}
    SPA->>SPA: Show order summary from server lines + Payment Element
    SPA->>ST: confirmPayment(redirect: "if_required")
    ST-->>SPA: succeeded / error
    SPA->>SPA: success → clear cart → /checkout/success
    SPA->>SPA: error → show message, keep cart
```

The summary on the payment page uses the **server's** lines and total, so the user always sees exactly what will be charged, even if a cached price in the cart is out of date.

### 6.5 Session restore

On app load, `AuthContext` calls `GET /api/auth/me`. Until it answers, protected routes show a spinner instead of redirecting, so refreshing `/cart` doesn't bounce the user to login.

---

## 7. Mock and Real Dependencies

| Dependency | In the POC | How |
|---|---|---|
| Book catalog | **Mock** | `data/books.json`, hand-written: real, well-known titles (including German classics) with made-up prices, 3–4 per genre. `npm run seed` upserts by `id`, so it can be re-run safely |
| Cover images | **Generated** | `BookCover` renders a typographic cover (title, author, genre color) in CSS when `coverImage` is null. No external image host, nothing to break, no licensing question. Real cover URLs can be added later per book |
| Payments | **Simulated** (no provider) | Demo card form in the browser; `4242…` succeeds, `4000 0000 0000 0002` is declined |
| OTP email | **Real Gmail SMTP** when deployed; **console** locally | `EMAIL_MODE=console` logs the code in the local server terminal. The server refuses to start with `console` mode on Vercel, so codes can never leak in production |
| Users | **Real** (Atlas) | Plus an optional `demo@…` account created by the seed script, as a fallback if email delivery fails during the demo |
| Orders, inventory, tax, shipping | **None** | Out of scope |

**Environment variables** (`.env.example`)

```
MONGODB_URI=
JWT_SECRET=
EMAIL_MODE=gmail              # or "console" (local only)
GMAIL_USER=
GMAIL_APP_PASSWORD=
```

`server/env.ts` validates these at startup.

---

## 8. Key Trade-offs

| Decision | What we gain | What we give up |
|---|---|---|
| Express as **one** Vercel function, same project as the SPA | One URL, one deploy, no CORS, cookies on one domain | Serverless limits: no in-memory state, cold starts, one function bundle for all routes |
| Cart in `localStorage` | No cart API or collection; instant UI | Not shared across devices; lost if storage is cleared |
| JWT in an httpOnly cookie | Stateless, fits serverless; not readable by JavaScript | Can't revoke a token before it expires (logout only clears the cookie) |
| `pendingSignups` collection instead of an `isVerified` flag | `users` stays clean; TTL tidies up by itself | One more model |
| Regex search instead of Atlas Search or a text index | Zero setup; supports partial matches like "dun" → "Dune" | Full collection scan; fine for 80 books, not for 80,000 |
| No webhooks; client confirms the payment | Much less setup; no webhook secret or signature check | No trustworthy server-side record of payment; would be the first thing to add for production |
| No rate-limit middleware | Nothing to configure (in-memory limiters don't work across serverless instances) | Only protection is the per-email cooldown and attempt limit in the DB; acceptable for a demo |
| Generated covers instead of real ones | Always loads, consistent look, no licensing risk | Less "real bookstore" feel than real covers |
| TanStack Query + Context, no Redux | Little code, clear separation of server state and client state | — |
| Tailwind instead of a component library | Custom look, small bundle | We build buttons, inputs and skeletons ourselves |

---

## 9. Technical Risks

| # | Risk | Likelihood / impact | Mitigation |
|---|---|---|---|
| R1 | Express-on-Vercel routing or bundling problems show up late | Medium / High | Deploy a "hello" endpoint + DB ping on day 1; keep `vercel.json` minimal |
| R2 | Too many MongoDB connections from serverless instances | Medium / Medium | Cache the Mongoose connection on `globalThis`; small `maxPoolSize` |
| R3 | Atlas blocks Vercel's changing IPs | High / High | Allow `0.0.0.0/0` for this demo cluster; strong DB password; demo-only data |
| R4 | Gmail rejects the login or flags mail as spam | Medium / High | Use an App Password (2-Step Verification on); test from the deployed function early; tell testers to check Spam |
| R5 | OTP email is slow, hits the monthly free quota, or lands in spam during the demo | Medium / High | Rehearse with the real inbox; check spam; resend cooldown limits waste; keep the seeded demo account as a fallback to log in |
| R6 | Cold start makes the first request slow in front of the customer | High / Low | Open the site a few minutes before the demo; skeletons cover the wait |
| R7 | Payment Element shows extra payment methods or redirects away | Low / Medium | `payment_method_types: ["card"]` and `redirect: "if_required"` |
| R8 | Price rounding errors in totals | Low / Medium | Integer cents everywhere; format only for display with `Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })` |
| R9 | Cart shows an outdated price | Low / Low | Server recalculates; payment page shows the server's summary |
| R10 | Pending "Add to cart" is lost during sign-up | Low / Medium | `sessionStorage` + `returnTo`; covered by an acceptance test in the rehearsal |
| R11 | Secrets leak into Git or the frontend bundle | Low / High | `.env` in `.gitignore`; only `VITE_`-prefixed keys reach the browser, and only the Stripe publishable key has that prefix |
| R12 | CSRF on cookie-authenticated POSTs | Low / Medium | SameSite=Lax cookie, same origin, API accepts only `application/json` |
| R13 | Time disappears into visual polish | Medium / Medium | Finish the full flow first (build order in REQUIREMENTS §10), then timebox polish |

---

## 10. What Would Change for Production (not in this POC)

Stripe webhooks and an `orders` collection; server-side cart; rate limiting with a shared store; proper email provider with a sending domain; refresh-token or session revocation; Atlas network peering or a fixed-IP egress; E2E tests in CI; German UI translation.
