# E-Bookstore Pro — POC

A small, complete online bookstore that proves one buyer journey end to end: **browse as a guest → sign up with an email OTP → add books to the cart → pay with a demo card form.**

- **Frontend:** React 18 + TypeScript, Vite, React Router, TanStack Query, Tailwind CSS (design tokens copied 1:1 from the approved UI design)
- **API:** Express (one Vercel Serverless Function), Mongoose/MongoDB, zod, JWT in an httpOnly cookie, bcryptjs
- **Integrations:** Gmail SMTP via Nodemailer (called from the server). There is **no payment provider**: checkout is a demo card form and no money moves (Stripe was removed on 2026-12-05)

Specs: [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md), [`docs/DESIGN.md`](docs/DESIGN.md), UI design in `docs/stitch_bookstore_visual_direction_showcase (1)/`. Progress: [`TASKS.md`](TASKS.md). Verification: [`VALIDATION.md`](VALIDATION.md).

---

## Quick start (local, no external accounts needed)

Requirements: **Node ≥ 20** (tested with 24) and **Docker** (for a local MongoDB) — or a MongoDB Atlas URI.

```bash
npm install
cp .env.example .env          # defaults work locally
npm run db:up                 # MongoDB 7 in Docker on localhost:27018
npm run seed                  # 71 books / 20 genres + demo user
npm run dev                   # web http://localhost:5173  ·  API http://localhost:3001
```

Open <http://localhost:5173>.

**Local fallback** (refused by the API when running on Vercel):

| Without… | What happens locally |
|---|---|
| Gmail credentials (`EMAIL_MODE=console`) | The OTP is printed in the API terminal: `[email:console] OTP for anna@example.de: 482913` |

**Checkout** is always a demo card form: `4242 4242 4242 4242` succeeds, `4000 0000 0000 0002` is declined, card data never leaves the browser, and the server only prices the order (`POST /api/checkout/quote`).

For **real OTP emails**, set `EMAIL_MODE=gmail`, `GMAIL_USER` and `GMAIL_APP_PASSWORD` (see *Gmail setup* below) and restart the API.

**Fallback demo account** (created by `npm run seed`): `demo@ebookstore.test` / `demo-reader-2026` (configurable with `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD`).

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | API (`tsx watch`, :3001) + Vite (:5173, proxies `/api`) |
| `npm run build` | Type-checks app + API, builds the SPA to `dist/` |
| `npm run typecheck` / `npm run lint` | TypeScript (app, API, tests) / ESLint |
| `npm test` | Vitest: unit tests + API integration tests (needs MongoDB on :27018; uses a throwaway `ebookstore_test` DB) |
| `npm run dev:e2e` then `npm run test:e2e` | Playwright: the full demo journey on desktop (1280 px) and mobile (375 px) |
| `npm run seed` | Upserts the real books in `data/books.json`, removes any other book (+ demo user). Safe to re-run |
| `npm run db:up` | Starts/creates the local MongoDB container |

> Playwright needs Chromium's system libraries. If they are missing on your machine (e.g. WSL), run it in the official image:
> `docker run --rm --network host --ipc=host -v "$PWD":/app -w /app mcr.microsoft.com/playwright:v1.49.0-noble npx playwright test`

## Environment variables

See [`.env.example`](.env.example).

| Variable | Where | Notes |
|---|---|---|
| `MONGODB_URI` | API | Atlas URI in production |
| `JWT_SECRET` | API | ≥ 16 chars; e.g. `openssl rand -hex 32` |
| `EMAIL_MODE` | API | `gmail` (default) or `console` (local only) |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | API | Required when `EMAIL_MODE=gmail` |
| `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD` | Seed script | Optional fallback login |

The API validates all of this at startup (`server/env.ts`) and fails fast with a readable message.

### Gmail setup

1. On the Google account that will send the codes, turn on **2-Step Verification**.
2. Create an **App Password** at <https://myaccount.google.com/apppasswords> (16 characters; spaces are ignored).
3. Set `EMAIL_MODE=gmail`, `GMAIL_USER=<that address>` and `GMAIL_APP_PASSWORD=<the app password>`, then restart the API.

The email text lives in `server/services/email.ts`. Gmail allows about 500 emails a day, which is plenty for a demo. If sending fails, the API terminal prints `[email] Gmail SMTP failed: …` (e.g. `Invalid login` = wrong App Password).

## Deploying to Vercel

1. **MongoDB Atlas:** create an M0 cluster and a DB user; Network Access → allow `0.0.0.0/0` (Vercel IPs change). Run `MONGODB_URI=… npm run seed` once from your machine.
2. **Vercel:** import the repository (framework preset **Vite**; build `npm run build`, output `dist`). `vercel.json` routes `/api/*` to the Express function in `api/index.ts` and everything else to the SPA.
3. Add the environment variables above (Production + Preview). Do **not** set `EMAIL_MODE=console`.
4. Deploy, then open the site once a few minutes before the demo to warm the function up.

## Project structure

```
api/index.ts                 Vercel entry → Express app
server/                      app.ts, env.ts, db.ts (cached connection), models/, routes/, middleware/, services/ (otp, email, ratings)
src/
  App.tsx                    Providers + routes (RequireAuth guards /cart, /checkout*)
  api/                       Typed fetch wrappers + ApiError
  components/                Header, Footer, BookCover, CoverFan, GenreTile, Toast, Alert, Skeleton, …  (ui.ts = design class recipes)
  features/home/             Home page
  features/catalog/          CatalogPage (all filters in the URL), FilterPanel, BookCard, Pagination, empty/error states
  features/book/             BookDetailPage, RateBook
  features/auth/             AuthContext (session restore), Login, Signup (2 steps + OTP input), RequireAuth
  features/cart/             cartReducer (pure, tested), CartContext (localStorage per user, pending add), CartPage
  features/checkout/         CheckoutPage (server-priced summary + demo card form; ?buy=<id> = one-book Buy now), SuccessPage
  lib/                       formatPrice (de-DE EUR), returnTo (open-redirect safe), pendingAdd, storage, covers
data/books.json              Real books (32): Goodreads' most-read lists of 2025; covers in public/covers/
scripts/seed.ts              Idempotent seed
tests/unit, tests/api, tests/e2e
```

**How the key flows work (for the walkthrough):**
- **Server vs. client state:** TanStack Query for catalog data (caching, `keepPreviousData` between pages, retry); two small contexts (`AuthContext`, `CartContext`) for client state.
- **Guest "Add to cart":** the book is saved to `sessionStorage` (`pendingAdd`) and the guest goes to `/signup?returnTo=<current URL>`. After login/sign-up, `CartContext` loads `cart:<userId>`, adds the pending book and shows a toast; the auth page navigates back to `returnTo`.
- **Route guards:** `RequireAuth` waits for the session restore (`GET /api/auth/me`) before deciding, so refreshing `/cart` never bounces to login.
- **Payments:** the client sends only `{ bookId, quantity }`; the API prices from MongoDB (`POST /api/checkout/quote`) and returns the authoritative lines and total, which the payment page displays. The card form is a demo; no money moves.
# e-bookstore-pro
