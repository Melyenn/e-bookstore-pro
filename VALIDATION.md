# VALIDATION — E-Bookstore Pro POC

> **Note (2026-12-05):** Stripe has since been removed. Checkout is now always the demo card form (what this report calls "mock payments"), priced by `POST /api/checkout/quote`. Rows below about the real Stripe Payment Element, `VITE_STRIPE_PUBLISHABLE_KEY` and `/checkout/payment-intent` no longer apply.

Validated on 2026-12-05, locally (WSL2, Node 24.19, MongoDB 7 in Docker, Chromium via `mcr.microsoft.com/playwright:v1.49.0-noble`).
The app ran in local mode: **console OTP** and **mock payments**, because no Stripe, EmailJS, Atlas or Vercel credentials were available in this environment. Everything below that says "verified" was actually executed; anything that depends on those accounts is listed under *Not verified*.

## 1. Implemented features

| Area | Implemented |
|---|---|
| Home (from the updated UI design) | Hero with search + "Browse all books", Kafka quote, 20 genre tiles with live counts (8 + "Show all 20 genres" on mobile), Bestsellers (top 6 by sales, links to `/books?bestseller=true`), three promises |
| Catalog `/books` | 12-per-page grid, typographic genre covers, German EUR prices, 20 scrollable genre chips + All, debounced (300 ms) title/author search in the header, filters + search combined, page reset to 1, URL state (`?q=&genre=&page=`), numbered pagination (desktop) / "Page x of y" (mobile), skeleton loading, empty state with suggestions, error state with Retry, "In cart ✓" state, toast with "View cart" |
| Auth | Sign-up step 1 (email + password, show/hide, "already has an account → Log in instead?") → step 2 (6 OTP boxes with paste/auto-advance, masked email, "Change email", 5-min expiry countdown, 60-s resend cooldown, attempts-left errors) · Login · Logout · session restore · `returnTo` (open-redirect safe) · context banner naming the book the guest wanted |
| Cart `/cart` (protected) | Lines with thumb cover, quantity stepper (1–10), Remove, live subtotal/total, sticky summary, empty-cart screen with genre tiles; persisted per user in `localStorage` (`cart:<userId>`) |
| Checkout `/checkout` (protected) | Step indicator, server-priced order summary, Stripe Payment Element (card only, themed with design tokens, `redirect: 'if_required'`), "Pay 39,97 €" button, decline error keeps the cart; local mock form when no Stripe keys |
| Success `/checkout/success` | Fanned covers + check badge, amount received, books ordered, Stripe payment reference (real mode), cart cleared |
| API | `GET /api/genres` (+counts), `GET /api/books` (q, genre, page, limit, ids), `POST /api/auth/signup/request-otp`, `POST /api/auth/signup/verify-otp`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/checkout/payment-intent`; uniform `{ error: { code, message, details } }` |
| Quality | Skip link, visible focus rings, `aria-pressed` chips, `aria-live` totals/toasts, alt text (`role="img"` + "Cover of {title} by {author}") on every cover, reduced-motion support, error boundary, 404 page |

## 2. Acceptance criteria (REQUIREMENTS §7)

Legend: ✅ verified by an executed test · 🟡 implemented, verified locally only in mock/console mode · ⛔ not verifiable here (needs external accounts)

### 7.1 Authentication
| Criterion | Status | Evidence |
|---|---|---|
| Send OTP → 6-digit code arrives by email within ~30 s | 🟡 | Code generated, hashed, stored, sent via `sendOtpEmail`; in console mode logged. Real Gmail delivery ⛔ not tested |
| OTP request made by backend; no private key / OTP in frontend or responses | ✅ | API test asserts the response doesn't contain the code; only `VITE_STRIPE_PUBLISHABLE_KEY` is exposed to the bundle |
| Right code → account created + logged in | ✅ | API test + E2E (desktop & mobile) |
| Wrong/expired code → error, no account; after N failures a new code is needed | ✅ | API tests: `OTP_INVALID` (attemptsLeft), `OTP_EXPIRED`, `OTP_TOO_MANY_ATTEMPTS` after 5; E2E shows "Incorrect code. 4 attempts left." |
| Passwords hashed (bcrypt) | ✅ | API test checks `$2…$10$` hash |
| Registered email rejected clearly | ✅ | API test `EMAIL_TAKEN`; UI shows "This email already has an account. Log in instead?" (screenshot) |
| Login + logout | ✅ | API test + E2E step 10 |

### 7.2 Access rules
| Criterion | Status | Evidence |
|---|---|---|
| Guest can browse/search/filter without login | ✅ | E2E steps 1–2 |
| Guest "Add to cart" → login/sign-up | ✅ | E2E step 3 (redirect to `/signup?returnTo=…`) |
| After sign-up, back on the same page with the book in the cart | ✅ | E2E step 6 (`/books?genre=Fantasy`, "Cart with 1 item", "In cart ✓") |
| Direct `/cart` or `/checkout` while logged out → login | ✅ | E2E "protected pages redirect guests to login" |

### 7.3 Catalog
| Criterion | Status | Evidence |
|---|---|---|
| Paginated grid with cover, title, author, genre, price | ✅ | E2E + screenshots |
| 60–80 books; every genre ≥ 3 | ✅ | 71 books; API test asserts ≥ 3 per genre (seed script also enforces it) |
| Pages show different books; page count matches | ✅ | API test (`totalPages = ceil(total/12)`), E2E page 2 and back |
| German price format `14,99 €` | ✅ | Unit test (`formatPrice`), E2E asserts `26,98 €`, `39,97 €` |

### 7.4 Search and filter
| Criterion | Status | Evidence |
|---|---|---|
| Partial, case-insensitive title/author search | ✅ | API test (`hOBb`, `goethe`), E2E (`HOB`) |
| All 20 genres selectable; All clears | ✅ | E2E (German Literature, Fantasy); chips rendered from API list |
| Search + filter combine; page resets to 1 | ✅ | API test (`goethe` + Travel); `page` removed from URL on every filter/search change |
| No results → empty state | ✅ | E2E ("No books match 'dragonz' in Fantasy") |

### 7.5 Cart
| Criterion | Status | Evidence |
|---|---|---|
| Add/remove/quantity update totals immediately | ✅ | Unit tests (reducer) + E2E (26,98 € → 39,97 €) |
| Survives refresh for the same user | ✅ | E2E reloads `/cart` and re-checks the total |
| Empty cart → Checkout disabled | ✅ (see deviation D5) | Empty cart shows the approved empty-cart screen with no checkout action; `/checkout` with an empty cart redirects to `/cart` |

### 7.6 Checkout
| Criterion | Status | Evidence |
|---|---|---|
| Amount computed on the server; client prices ignored | ✅ | API test sends `priceCents: 1` / `amountCents: 5` and gets `3997`; duplicates and qty > 10 rejected |
| `4242…` succeeds → success screen, cart cleared, payment in Stripe dashboard | 🟡 | Success screen + cleared cart ✅ in E2E (mock mode). Real Stripe PaymentIntent + dashboard ⛔ not tested (no test keys) |
| `4000 0000 0000 0002` → error, cart kept | 🟡 | ✅ in E2E with the mock form; with real Stripe the message comes from `confirmPayment` |
| Card data only goes to Stripe Elements | ✅ by design | Real mode uses Stripe's iframe Payment Element; the API never receives card fields (mock form also keeps them in the browser) |

### 7.7 Frontend quality
| Criterion | Status | Evidence |
|---|---|---|
| Desktop ≥ 1280 and mobile ≈ 375 without horizontal scroll | ✅ | E2E "no horizontal scrolling" on both projects; screenshots |
| Loading state on every fetch; readable error on failure | ✅ | Skeletons (catalog, home shelves, checkout), spinners (session/cart); E2E aborts `/api/books` → error card → Retry recovers |
| Keyboard reachable + visible focus | ✅ | Scripted Tab walk on `/books`: every stop had a focus ring; OTP typed by keyboard in E2E |
| Alt text on every cover | ✅ | Covers are `role="img"` with "Cover of {title} by {author}" (decorative illustrations are `aria-hidden`) |

### 7.8 Deployment
| Criterion | Status |
|---|---|
| Public Vercel URL over HTTPS | ⛔ not deployed (needs the owner's Vercel/Atlas accounts). `vercel.json`, `api/index.ts`, `api/tsconfig.json` and env validation are in place |
| Secrets only in Vercel env vars | ✅ in code: `.env` is git-ignored; only `VITE_STRIPE_PUBLISHABLE_KEY` reaches the browser; `sk_live_` and `EMAIL_MODE=console` on Vercel are rejected at startup |
| All criteria pass on the deployed URL | ⛔ pending deployment |

## 3. Test and build results (actual runs)

| Command | Result |
|---|---|
| `npm run typecheck` | ✅ passes (app, API, tests) |
| `npm run lint` | ✅ 0 problems |
| `npm run build` | ✅ `dist/assets/index-*.js` 293.8 kB (88.7 kB gzip), CSS 33.3 kB (6.5 kB gzip) |
| `npm test` (Vitest) | ✅ **5 files, 31 tests passed** — formatPrice, cartReducer, OTP rules, returnTo/pagination/mock card/surname, API integration (catalog, sign-up/OTP, login/logout, checkout pricing & validation, non-JSON rejection) against MongoDB |
| `npm run test:e2e` (Playwright, desktop 1280 + mobile 375) | ✅ **10 passed** — full demo journey (§8 steps 1–10), protected-route redirects, wrong-password message, catalog error + Retry, no horizontal scroll on 5 screens |
| Manual API smoke test with `curl` | ✅ all documented status codes and error codes returned as specified |

Failures found and fixed during validation: thumbnail titles clipped by letter-spacing; hero covers bunched; Le Guin abbreviated to "Guin"; OTP focus lost after a wrong code; a TS shadowing error in the login route; a potential race where an empty cart could be persisted before the user's cart loaded. Three E2E/test failures were test bugs (strict locator, Playwright glob `?`, a wrong pagination expectation) and were corrected in the tests.

## 4. UI validation

Screens were rendered with Playwright and compared side by side with the design HTML rendered at the same width (1280 px; 375/390 px for mobile).

| Screen | Result |
|---|---|
| Catalog (desktop, Fantasy filter) | Matches: title + count line, chip row with active chip, results bar with "Fantasy ×" + "Clear filters", 4-column cards (genre band, serif title, small-caps author, genre tag, green price, pill button), numbered pagination, toast |
| Catalog (mobile) | Matches: compact header with icon buttons, sticky full-width search, 2-column grid, "Previous · Page 1 of 6 · Next" |
| Empty / error / loading | Matches the three state designs (tilted covers, message, Clear search, genre suggestions, "Start with a genre"; calm error card + Retry; 8 skeleton cards) |
| Home (desktop + mobile) | Matches structure and tokens. The design's own hero cover stack overlaps the CTA when rendered; ours keeps the "casually stacked" intent without overlapping |
| Sign-up step 1 / step 2, Login | Matches (visual panel, 440 px card, context banner, step label, error banners, OTP boxes, countdown, disabled "Resend in 0:59"). Login has no design; it reuses the sign-up layout |
| Cart, empty cart | Matches (line cards, stepper, Remove, sticky summary with 32 px total, lock line; empty composition + 4 genre tiles) |
| Checkout, success | Matches (step indicator, Payment card, card group, error banner, "Pay 39,97 €", order summary; success fan + check badge, amount, list, actions). On mobile the summary is shown above the payment form |

## 5. Assumptions and deviations

| # | Deviation / assumption | Why |
|---|---|---|
| D1 | Routes: **`/` is the Home page, the catalog is `/books`** (DESIGN.md had the catalog at `/`) | The updated UI design adds a dedicated Home page. Demo step 1 starts on `/books` or via "Browse all books" |
| D2 | `GET /api/genres` also returns `counts`; `GET /api/books` accepts `ids` | Genre tiles show book counts; "Staff picks" needs specific books. Both are additive and backwards compatible |
| D3 | `POST /api/checkout/payment-intent` also returns `mode` and each line's `author`/`category` | The client must know whether to mount Stripe or the local mock; covers in the summary need author and genre |
| D4 | **Local mock payment mode** when `STRIPE_SECRET_KEY` is empty | Lets the whole journey run without Stripe accounts (like `EMAIL_MODE=console`). Refused on Vercel |
| D5 | Empty cart shows the approved empty-cart screen (no Checkout button) instead of a disabled button | Follows the UI design; the intent (can't check out with an empty cart) holds, and `/checkout` redirects to `/cart` |
| D6 | Cover colors vary per book (7 design tone pairs), genre shown as the cover label | Matches the catalog design, where books of one genre have different colors. Genre tiles use the fixed genre→tone map from the Home design |
| D7 | Catalog has 71 books (3–4 per genre); design mock counts ("64", "Fantasy 12 books") are placeholders | REQUIREMENTS: 60–80 books, 3–4 per genre |
| D8 | `EMAIL_CONSOLE_FILE` (local console mode only) also writes the OTP to a file | Lets the E2E test read the code. Console mode is refused on Vercel |
| D9 | `GET /api/auth/me` returns 401 for guests, as specified, so browsers log a 401 in the console on every guest page load | Kept to the contract; harmless |
| D10 | "In cart ✓" links to the cart instead of adding another copy | Avoids accidental duplicates; quantities are changed in the cart |

## 6. Known limitations and remaining issues

- **Not verified against real services:** Stripe test payments (PaymentIntent creation, Payment Element rendering, dashboard amount), Gmail delivery, MongoDB Atlas, and the Vercel deployment (routing of `/api/*` through `api/index.ts`). These need the owner's accounts; follow README → *Deploying to Vercel*, then re-run the demo scenario on the public URL.
- The real Stripe Payment Element is themed with the design tokens but was not visually checked (it loads from Stripe).
- No rate limiting beyond the per-email OTP cooldown and attempt limit (as in DESIGN §8). No webhooks, orders or confirmation emails (out of scope).
- JWT logout only clears the cookie (no server-side revocation), as designed.
- Cart lives in `localStorage` per user and browser; it isn't shared across devices.
- Fonts and Material Symbols load from Google Fonts; offline demos would fall back to system fonts.
