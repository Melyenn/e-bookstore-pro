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
| T16 | Deploy: Vercel + Atlas + EmailJS + Stripe test keys; run demo on public URL | Public URL passes §8 scenario | ⛔ needs owner's accounts and credentials |
