# Opening "Read a sample" faster — design

**Date:** 2026-12-08 · **Size:** small change

## Intent and why

Clicking **Read a sample** on a book page takes ~3.6 s before the first page is
readable. Measured today (Playwright + CDP, wire bytes, local dev against the real
Google Books viewer):

| | book 78 | book 73 |
|---|---|---|
| Click → first readable page | 3 595 ms · 14 req · 681 KB | 3 576 ms · 15 req · 704 KB |
| ├ Google viewer library (`www.google.com`) | 263 KB | 261 KB |
| ├ page scans + View API (`books.google.com.vn`) | 426 KB | 450 KB |
| └ page scans actually fetched | 2 | 3 |
| Turn to page 2 / page 3 | 1 KB / 2 KB | 2 KB / 2 KB |
| Re-open with the library already in memory | 1 048 ms · 10 KB | 926 ms · 8 KB |

Two things follow. **The reader already loads page by page** — 2–3 scans at open, and
a page turn costs 1–2 KB because the next scan is already in the viewer's one-page-taller
host (`SampleReader.tsx:118-120`); nobody downloads the whole 12-page sample. And
**the wait is not the pages, it is the ~260 KB library plus the handshake in front of
them**: once the library is loaded, the same open takes ~1 s and ~10 KB.

So: move the library and the first page off the click, without charging readers who
never click.

## Goals

- Clicking **Read a sample** feels immediate — no visible spinner in the normal case.
- A reader who opens a book page and never clicks downloads **0 extra bytes**.
- No regression in the book page's own render (nothing new before LCP/TTI).

## Non-goals

- Changing how pages are paginated or prefetched inside the sample — already optimal.
- Raising `SAMPLE_PAGE_LIMIT` or otherwise changing what the sample shows.
- Touching the reader's UI, themes, zoom, progress bar or end-of-sample page.

## Anti-goals

- Prefetching Google's library for every book-page view (≈260 KB, 2.6× the whole app
  bundle at 98 KB gzip) — this is the cost we are trying not to inflict.
- Storing or hotlinking Google's page scans. The scans need a session-bound `sig` token
  the viewer obtains itself, and holding them is outside Google's terms; the repo
  deliberately stores only ISBNs (`scripts/fetch-previews.ts`).

## Constraints

- The sample pages must keep coming from Google's Embedded Viewer.
- The 32 catalog books are in copyright, so the store cannot hold sample content itself.
- `fitWidth()` reads `clientWidth`/`clientHeight`, so a pre-rendered reader must be
  hidden with real layout dimensions (`visibility`/off-screen, **not** `display: none`).
- Mobile has no hover; `pointerdown` arrives ~100 ms before `click`.

## Approaches considered

1. **Warm on page mount** — load the library at idle on every book-page view. Fastest
   open, but charges ~260 KB to every visitor including the majority who never click.
   Rejected: that is the anti-goal.
2. **Warm on intent, pre-render hidden** *(chosen)* — `preconnect` only at page level
   (0 bytes); on `pointerenter`/`focus`/`pointerdown` of the button, load the library and
   build page 1 into a hidden host; on click, just reveal it. Non-clickers pay nothing;
   clickers pay the same bytes they pay today, but spent before the click.
3. **Store our own sample content, paginate from `/api/books/:id/sample?page=n`** —
   theoretically fastest (same-origin, page 1 inlinable in the book payload) and it is
   where "load one page at a time ourselves" leads. Rejected for now: it needs sample
   content the store is allowed to hold, which the current catalog does not have. It
   stays the right answer if the catalog ever moves to public-domain titles.

## The how, as decided

1. **`index.html`** — add `preconnect` for `https://www.google.com`,
   `https://books.google.com` and `https://books.googleusercontent.com`. No requests,
   just DNS + TLS warmed; worth ~100–300 ms later.
2. **`googleBooksViewer.ts`** — unchanged contract; `loadViewerApi()` already caches its
   promise per page load, so calling it early and again on click is free.
3. **`BookPreview.tsx`** — stop gating the reader on `open`. Keep `SampleReader` mounted
   once warming has been triggered, inside a wrapper that is hidden but laid out, and let
   `open` only control `showModal()` and visibility. Warm triggers on the button's
   `pointerenter`, `focus` and `pointerdown`; warming happens at most once per book page.
4. **`SampleReader.tsx`** — while hidden, do the normal load (viewer + page 1); render the
   book's cover as the first thing visible so that a click arriving before page 1 shows the
   cover rather than an empty frame, and swap to page 1 when it is ready.
5. Readers who click straight away without any intent event still get today's path, now
   with `preconnect` already done.

## Left to the builder

- Exact hidden-wrapper technique (off-screen vs `visibility: hidden` + `pointer-events: none`),
  as long as `fitWidth()` still measures the real page area and the hidden reader is out of
  the accessibility tree and the tab order until opened.
- Whether the cover-as-first-page lives in `SampleReader` or in the wrapper.
- Test shape: the existing Playwright e2e covers opening the reader; extend it rather than
  adding a new spec if that reads better.

## Measured result (2026-12-08, after implementation)

Same probe, same machine, real Google Books viewer, book 78:

| | before | after |
|---|---|---|
| Click → first page on screen | 3 595 ms · 681 KB | **57 ms · 0 KB** |
| Google requests on a book page with no intent | 0 (nothing warmed) | 0 — only the two pre-existing `fonts.googleapis.com` CSS requests |
| Where the cost moved to | the click | the intent window: 11 requests · 302 KB after `pointerenter` |

The library plus the first page took 3 233 ms to be ready off-screen on a cold cache, which is longer
than a real hover: a reader who clicks immediately still waits, and sees the book's cover rather than
an empty frame while they do. The win is unconditional for anyone whose pointer rests on the button,
and the book page itself still fetches nothing from Google for readers who never open a sample.

## Correction (2026-12-08, after review on screen)

The cover was first rendered at `size="card"`, which for a book with real cover art carries
`w-full` — it stretched across the whole reader and cropped, reading as a broken page rather than a
placeholder. It is now the fixed 120 x 180 `anchor` cover, and it fades in only after 400 ms, so a
reader whose sample was built during their intent never sees it at all. It is shown while the first
page is still coming, not in the `unavailable` or `error` states, which keep their own copy.
