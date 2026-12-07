# E-Bookstore Pro — Implementation Tasks

Sources: `docs/REQUIREMENTS.md` (v3), `docs/DESIGN.md`, approved UI design in `docs/stitch_bookstore_visual_direction_showcase (1)/` (Cozy Bookstore design system, 15 screens).

Legend: ✅ done and verified · 🟡 done, verified locally only (mock/console mode) · ⛔ blocked on external accounts

| # | Task | Acceptance criteria | Status |
|---|---|---|---|
| T1 | Project skeleton: Vite + React + TS + Tailwind, Express API, `vercel.json`, env validation, scripts | `npm run dev` serves SPA :5173 + API :3001; `npm run build` passes | ✅ |
| T2 | Design tokens (copied from the design's Tailwind config) + shared components: Header (desktop/mobile, guest/logged-in), Footer, BookCover, CoverFan, GenreTile, Toast, Alert, Skeleton, StepIndicator, PasswordField, SearchField | Tokens 1:1; components reused across pages | ✅ |
| T3 | Mock catalog `data/books.json` (71 books, 20 genres) + idempotent seed + demo user | 60–80 books; every genre 3–4 | ✅ |
| T4 | Catalog API: `GET /api/genres` (+counts), `GET /api/books` (q, genre, page, limit, ids) | Regex search on title/author; bad genre → 400; sorted by title | ✅ |
| T5 | Catalog page `/books`: grid, chips, search (debounced, URL state), results bar, pagination, loading/empty/error | Matches catalog desktop/mobile/loading/empty/error designs | ✅ |
| T6 | Home page `/` (new in updated design): hero, quote, genre tiles, staff picks, German shelf, promises | Matches home desktop/mobile designs | ✅ |
| T7 | Auth API: request-otp, verify-otp, login, logout, me (bcrypt, hashed OTP, TTL, 60 s cooldown, 5 attempts) | Error codes per DESIGN §5.2; OTP never in responses | ✅ (email delivery 🟡 console mode) |
| T8 | Auth UI: Signup step 1 + 2 (OTP boxes, countdown, resend), Login, AuthContext, RequireAuth, returnTo, context banner | Session restored on refresh; guards redirect to `/login?returnTo=` | ✅ |
| T9 | Cart: reducer, CartContext (`cart:<userId>`), pending guest add, cart + empty-cart pages | Totals update immediately; survives refresh | ✅ |
| T10 | Checkout API: server-priced PaymentIntent | Client prices ignored; CART_EMPTY / BOOK_NOT_FOUND / VALIDATION_ERROR / 401 | ✅ (Stripe call 🟡 mock without keys) |
| T11 | Checkout UI: server summary, Stripe Payment Element, decline handling, success page; local mock payment form | `4242…` success + cart cleared; `…0002` error + cart kept | 🟡 verified with mock; real Stripe needs test keys |
| T12 | Polish: responsive 375/768/1280, focus rings, skip link, alt text, reduced motion, error boundary, 404 | No horizontal scroll; keyboard reachable | ✅ |
| T13 | Tests: Vitest unit + API integration (31 tests), Playwright E2E desktop + mobile (10 tests) | All green | ✅ |
| T14 | Visual validation vs. design screenshots; fix discrepancies | See VALIDATION.md §4 | ✅ |
| T15 | Docs: README, `.env.example`, VALIDATION.md | Setup reproducible from README | ✅ |
| T16 | Deploy: Vercel + Atlas + Gmail SMTP; run demo on public URL | Public URL passes §8 scenario | ⛔ needs owner's accounts and credentials |
| T17 | Catalog search & cart UX: left filter column (multi-genre, popularity/rating, year, price; own scroll, hideable; full-screen sheet on phones), Search in All/Title/Author, sort, removable filter chips; card − n + stepper | API + E2E tests cover new params and stepper | ✅ |
| T18 | Book page `/books/:id-:slug`: cover, title/author/rating/year, buy box with − n + stepper, description, details, more by author, more in genre; `GET /api/books/:id`; covers/titles link here from catalog, home and cart | API, unit and E2E tests | ✅ |
| T19 | Remove Stripe: demo card form only, `POST /api/checkout/quote` (server-priced, no client secret), Stripe env vars and packages removed | All tests green; no `stripe` references in code | ✅ |
| T20 | Real data for Goodreads' 12 most-read books of 2025 (`data/top-books-2025.json`: title, author, exact publication date, publisher, own summary, English-edition cover in `public/covers/`); covers shown everywhere; Buy now = one-book checkout (`/checkout?buy=<id>`, cart untouched); equal Add to cart / Buy now buttons | Seeded 83 books; unit, API and E2E tests green | ✅ |
| T21 | Buy now next to every Add to cart (cards, shelves, book page) at the same 44 px height (`BuyActions`); readers rate books 1–5 stars on the book page (`PUT /api/books/:id/rating`, average = mock baseline + readers) | API + E2E tests (heights measured) | ✅ |
| T22 | Real books only: mock catalog removed; 32 real books (Goodreads 2025 overall top 12 + 20 from its genre lists) with real metadata and covers; no mock ratings/sales; decorative covers are real covers; Add + Buy always side by side, labels shorten to "Add"/"Buy" in narrow cards (container query) | Seed: 32 books / 12 genres; unit, API, E2E green | ✅ |
| T23 | OTP email via Gmail SMTP (Nodemailer + App Password) instead of EmailJS; `EMAIL_MODE=gmail\|console`, `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Typecheck, lint, unit/API tests green; real delivery needs owner's Gmail | ✅ |
| T24 | Checkout delivery step: a three-field address (name, phone, free-form address), delivery options priced by the server (standard 2,99 € / free from 20 €, express 5,99 €), no tax line — catalog prices are final; address + delivery frozen onto the order and shown on the success screen and in order history; last address remembered per reader | Unit (shipping math, address rules), API (quote per method, order refuses an undeliverable address, orders from older shapes still open) and E2E (validation, re-pricing, saved address) green | ✅ |
| T25 | Checkout safety net: data router (`createBrowserRouter`) so `useBlocker` can ask "Leave without finishing your order?" before a reader navigates away from a filled-in, unpaid checkout (plus `beforeunload` for closing the tab); silent once the order is placed or when the address is already saved. Address fields relaxed to free text (name, address) and digits-only phone | Unit (dirty check, digit filter, free-text address), API (empty address refused) and E2E (dialog on a header link, Stay keeps the typed details, saved address never nags) green | ✅ |
| T26 | The reader owns what we keep: *"Save this address for next time"* checkbox at checkout (unticking also wipes anything kept earlier) and an account page `/account` listing the saved delivery address with Edit / Delete, plus Log out (which the phone header no longer has room for); header shows a person icon instead of the reader's email address (the address stays as the link's accessible name and tooltip); address fields extracted into a shared `AddressFields` | E2E: account page shows the saved address after an order, Delete empties it, the next checkout starts blank, unticking keeps nothing; no horizontal overflow at 375 px | ✅ |

