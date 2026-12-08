# Sample Reader Open Speed Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make "Read a sample" open with no visible wait, while a reader who never clicks it downloads zero extra bytes.

**Architecture:** `index.html` gains `preconnect` hints only (0 bytes). `BookPreview` starts warming on the button's first intent event (`pointerenter` / `focus` / `pointerdown`): it mounts `SampleReader` into a stable detached container that an effect parks in an off-screen, full-viewport, `inert` wrapper, and moves into the `<dialog>` on open — so the viewer and page 1 are built before the click and survive a close/re-open. `SampleReader` gains an `active` prop (keys only while open) and shows the book's own typographic cover while page 1 is still loading.

**Tech Stack:** React 18 + TypeScript, Vite, Playwright (e2e). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-08-sample-reader-open-speed-design.md`

## Global Constraints

- The sample pages keep coming from Google's Embedded Viewer; never store or hotlink its page scans.
- A book page where the reader is never warmed must issue **0** requests to Google (`preconnect` is allowed: DNS/TLS only, no request).
- A pre-rendered reader must be hidden with real layout dimensions — `visibility: hidden` / off-screen, **never** `display: none` — because `fitWidth()` (`SampleReader.tsx:109-125`) reads `clientWidth`/`clientHeight`.
- The hidden reader must be out of the tab order and the accessibility tree, and must not react to keyboard input.
- Don't change `SAMPLE_PAGE_LIMIT` (12), the reader's UI, themes, zoom, progress bar or end-of-sample page.
- `createPortal`'s container must stay the *same* element for the reader's whole life — changing the portal target remounts the subtree and would rebuild the viewer. Move the container in the DOM instead.
- Unit tests run in `environment: 'node'` with no DOM library, so all tests here are Playwright e2e.

## Review Focus

1. **Book with no sample** (`previewIsbns: []`) — renders the "No free sample" note, warms nothing, requests nothing from Google. *(Task 1)*
2. **Click with no prior intent** (keyboard `Enter`, a tap that lands instantly) — must still open; today's path, just with `preconnect` done. *(Task 2)*
3. **Hidden reader must be inert** — `ArrowRight` / `Space` on the book page before opening must not turn pages, scroll the hidden reader, or move focus into it. *(Task 2)*
4. **Close then re-open** — the second open must show page 1 again (the preserved viewer), not an empty frame or a reload. *(Task 2)*
5. **Google slow or blocked** — the reader opens showing the cover, then the existing error state with a working Retry. *(Task 3)*

---

### Task 1: `preconnect`, a fake Google Books fixture, and warm-on-intent

**Files:**
- Modify: `index.html` (in `<head>`, next to the existing font `preconnect`s)
- Modify: `src/features/book/BookPreview.tsx`
- Create: `tests/e2e/fakeGoogleBooks.ts`
- Test: `tests/e2e/sample-reader.spec.ts`

**Interfaces:**
- Consumes: `loadViewerApi()` from `./googleBooksViewer` — already caches its promise per page load, so calling it early and again later is free.
- Produces:
  - `installFakeGoogleBooks(page: Page, opts?: { delayMs?: number; fail?: boolean; pages?: number }): Promise<{ jsapiRequests: () => number }>` in `tests/e2e/fakeGoogleBooks.ts`.
  - `BookPreview` internals used by later tasks: a `warm` state set by `warmOnIntent()`, and the button's `onPointerEnter` / `onFocus` / `onPointerDown` handlers.

- [ ] **Step 1: Write the fake Google Books fixture**

`installFakeGoogleBooks` routes `https://www.google.com/books/jsapi.js` and fulfils it with `content-type: application/javascript` holding a script that defines `window.google.books` satisfying the `GoogleBooks` interface in `src/features/book/googleBooksViewer.ts`:

- `DefaultViewer(el)` whose `load(ids, onNotFound, onSuccess)` builds, inside `el`, a `div.overflow-scrolling` containing `opts.pages ?? 3` page slots shaped like Google's (`<div><div class="pageImageDisplay"><img …></div></div>`), each slot 600 px tall with an inline `data:image/svg+xml` image 400 px tall (a plain rectangle — never book content), then calls `onSuccess()` after `opts.delayMs ?? 0` ms. With `opts.fail`, it never calls either callback.
- `nextPage` / `previousPage` scroll that container by one slot; `getPageId` / `goToPageId` / `resize` / `zoomIn` / `zoomOut` are no-ops returning sane values.
- `load(opts)` / `setOnLoadCallback(cb)` call `cb` on the next tick.

It counts matched requests and returns `{ jsapiRequests }`. Fulfilling the route means no test in this plan touches the network.

- [ ] **Step 2: Write the failing tests**

In `tests/e2e/sample-reader.spec.ts` (book id `78` has `preview_isbns`; book id with an empty list comes from `data/books.json` — pick one and name it in a `const`):

```ts
test('a book page asks Google for nothing until the reader is wanted', async ({ page }) => {
  const google = await installFakeGoogleBooks(page);
  await page.goto('/books/78');
  await expect(page.getByRole('button', { name: 'Read a sample' })).toBeVisible();
  await page.waitForTimeout(1500);
  expect(google.jsapiRequests()).toBe(0);
});

test('hovering the button loads the viewer before any click', async ({ page }) => {
  const google = await installFakeGoogleBooks(page);
  await page.goto('/books/78');
  await page.getByRole('button', { name: 'Read a sample' }).hover();
  await expect.poll(google.jsapiRequests).toBe(1);
});

test('focusing the button by keyboard warms it too', /* same, with .focus() instead of .hover() */);

test('a book with no sample warms nothing', async ({ page }) => {
  const google = await installFakeGoogleBooks(page);
  await page.goto(`/books/${BOOK_WITHOUT_SAMPLE}`);
  await expect(page.getByText('No free sample for this book')).toBeVisible();
  await page.waitForTimeout(1500);
  expect(google.jsapiRequests()).toBe(0);
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run `npm run dev:e2e` in one shell, then:
`npx playwright test tests/e2e/sample-reader.spec.ts --project=desktop`
Expected: the "asks Google for nothing" and "no sample" tests pass already; the two warming tests FAIL (`jsapiRequests()` stays 0).

- [ ] **Step 4: Add the `preconnect` hints**

In `index.html`, after the existing font `preconnect`s: `https://www.google.com`, `https://books.google.com`, `https://books.googleusercontent.com`. No `crossorigin` (these are not CORS font fetches). Add a one-line comment saying they exist for the sample reader and cost no requests.

- [ ] **Step 5: Warm on intent in `BookPreview`**

Add `const [warm, setWarm] = useState(false)` and `const warmOnIntent = () => { if (hasSample) setWarm(true); }`. Wire `onPointerEnter`, `onFocus` and `onPointerDown` on the "Read a sample" button to it; `open` implies warm. Call `void loadViewerApi().catch(() => {})` once when `warm` first turns true, so the 260 KB library downloads during the intent window (`SampleReader` will reuse the same cached promise). Nothing renders yet — Task 2 mounts the reader.

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npx playwright test tests/e2e/sample-reader.spec.ts --project=desktop --project=mobile`
Expected: 4 passed (on mobile the hover test passes via `pointerdown`; if `hover()` is a no-op there, use `tap()` on a `pointerdown`-only assertion).

- [ ] **Step 7: Typecheck and lint**

Run: `npm run typecheck && npm run lint`
Expected: both clean.

- [ ] **Step 8: Commit**

```bash
git add index.html src/features/book/BookPreview.tsx tests/e2e/fakeGoogleBooks.ts tests/e2e/sample-reader.spec.ts docs/superpowers
git commit -m "perf: preconnect to Google Books and load the viewer on reader intent"
```

---

### Task 2: Pre-render the reader in a hidden host and reveal it on click

**Files:**
- Modify: `src/features/book/BookPreview.tsx`
- Modify: `src/features/book/SampleReader.tsx:400-419` (the document `keydown` listener) and its props
- Test: `tests/e2e/sample-reader.spec.ts`

**Interfaces:**
- Consumes: `warm` / `warmOnIntent` from Task 1.
- Produces: `SampleReader({ book, onClose, active }: { book: BookDetail; onClose: () => void; active: boolean })` — `active` is `false` while the reader is parked off-screen.

- [ ] **Step 1: Write the failing tests**

Appended to `tests/e2e/sample-reader.spec.ts`:

```ts
test('after hovering, the click opens page 1 with no loading state', async ({ page }) => {
  await installFakeGoogleBooks(page, { delayMs: 300 });
  await page.goto('/books/78');
  const btn = page.getByRole('button', { name: 'Read a sample' });
  await btn.hover();
  await expect.poll(() => page.locator('.pageImageDisplay img').count()).toBeGreaterThan(0);
  await btn.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByText('Opening the sample…')).toHaveCount(0);
  await expect(page.getByText('Free sample · page 1')).toBeVisible();
});

test('clicking with no prior intent still opens the reader', /* click without hover/focus → page 1 visible */);

test('the parked reader ignores the keyboard and the tab order', async ({ page }) => {
  // hover to warm, wait for pages, then on the book page:
  // - press ArrowRight and Space → still "Free sample · page 1" once opened (no page was turned)
  // - the reader's own buttons are not reachable: expect(page.getByRole('button', { name: 'Next page' })).toHaveCount(0)
});

test('closing and re-opening shows page 1 again', async ({ page }) => {
  // open, Escape, re-open → 'Free sample · page 1' visible, and jsapiRequests() is still 1
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx playwright test tests/e2e/sample-reader.spec.ts --project=desktop`
Expected: the four new tests FAIL (no `.pageImageDisplay` exists before the click; "Opening the sample…" shows).

- [ ] **Step 3: Gate the keyboard on `active` in `SampleReader`**

Add the `active` prop. In the `onKeyDown` handler (`SampleReader.tsx:400`), return immediately when `!active` — read it through the existing `keyHandler` ref so the listener stays stable.

- [ ] **Step 4: Restructure `BookPreview` around a stable container**

- `const container = useRef<HTMLDivElement>(); container.current ??= document.createElement('div');` — give it `className="w-full h-full"`.
- Render `{warm && createPortal(<SampleReader book={book} onClose={closeReader} active={open} />, container.current)}`.
- Render the park: `<div ref={park} inert aria-hidden="true" className="fixed left-[-10000px] top-0 w-screen h-[100dvh] invisible overflow-hidden" />` — full viewport so `fitWidth()` measures the page area the dialog will have, `invisible` (not `hidden`) so layout is real, `inert` so it is out of the tab order and the a11y tree. (`inert` needs `extends React.HTMLAttributes` support in React 18 types; if TS rejects the prop, set it via the effect with `setAttribute('inert', '')`.)
- One effect on `[open, warm]`: append `container.current` to `dialog.current` when `open`, otherwise to `park.current`. Moving the node preserves the viewer's DOM and loaded images; it must run after the existing `showModal()` effect, so keep `showModal()` ordering by doing the move in the same effect, before `showModal()`.
- Keep the `<dialog>` and all of today's open/close/history behaviour; delete only the `{open && …}` gate.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx playwright test tests/e2e/sample-reader.spec.ts --project=desktop --project=mobile`
Expected: all tests pass. If the move into the dialog leaves the pages mis-sized, the existing `ResizeObserver` (`SampleReader.tsx:309-322`) should relayout; if it does not fire because the box is identical, that is the intended case — no relayout needed.

- [ ] **Step 6: Check the existing journey still passes**

Run: `npx playwright test tests/e2e/demo-journey.spec.ts --project=desktop --project=mobile`
Expected: unchanged pass.

- [ ] **Step 7: Typecheck and lint**

Run: `npm run typecheck && npm run lint`
Expected: both clean.

- [ ] **Step 8: Commit**

```bash
git add src/features/book/BookPreview.tsx src/features/book/SampleReader.tsx tests/e2e/sample-reader.spec.ts
git commit -m "perf: build the sample reader off-screen on intent and reveal it on click"
```

---

### Task 3: Show the book's cover while page 1 is still loading

**Files:**
- Modify: `src/features/book/SampleReader.tsx` — `ReaderStatus` (`SampleReader.tsx:632`) and its call site (`SampleReader.tsx:507`)
- Test: `tests/e2e/sample-reader.spec.ts`

**Interfaces:**
- Consumes: `BookCover` from `../../components/BookCover` (`size="card"`, the book's own title/author/category — no book content).
- Produces: `ReaderStatus({ status, book, onRetry }: { status: Exclude<Status, 'ready'>; book: BookDetail; onRetry: () => void })`.

- [ ] **Step 1: Write the failing tests**

```ts
test('a click that beats page 1 shows the cover, not an empty frame', async ({ page }) => {
  await installFakeGoogleBooks(page, { delayMs: 4000 });
  await page.goto('/books/78');
  await page.getByRole('button', { name: 'Read a sample' }).click(); // no warm window
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('img', { name: /^Cover of / })).toBeVisible();
  await expect(page.getByText('Free sample · page 1')).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('img', { name: /^Cover of / })).toHaveCount(0);
});

test('a viewer that never loads keeps the error state and its Retry', async ({ page }) => {
  await installFakeGoogleBooks(page, { fail: true });
  // open → cover visible, then the existing error copy and an enabled Retry control
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx playwright test tests/e2e/sample-reader.spec.ts --project=desktop`
Expected: FAIL — no cover is rendered while loading.

- [ ] **Step 3: Render the cover in `ReaderStatus`**

Pass `book` down. For `status === 'loading'`, render `<BookCover book={book} size="card" className="max-h-[70%]" />` above the existing spinner and "Opening the sample…" text, keeping the `role="status"` wrapper and the copy for assistive tech. Leave the `unavailable` and `error` branches as they are, except that they too sit above the cover.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx playwright test tests/e2e/sample-reader.spec.ts --project=desktop --project=mobile`
Expected: all pass.

- [ ] **Step 5: Typecheck, lint, full test suite**

Run: `npm run typecheck && npm run lint && npm test`
Expected: all clean (the unit/API suites are untouched).

- [ ] **Step 6: Re-measure and record the result**

Re-run the throwaway probe from the spike against the new build and append the before/after numbers to the spec's table: `node <scratchpad>/measure.mjs 78`. The interesting number is time from click to the first readable page after a hover (expected: well under the 3 595 ms baseline). If the probe is gone, note the DevTools steps instead. This step produces a doc change, not code.

- [ ] **Step 7: Commit**

```bash
git add src/features/book/SampleReader.tsx tests/e2e/sample-reader.spec.ts docs/superpowers
git commit -m "feat: show the book cover while the sample's first page loads"
```
