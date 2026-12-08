import { expect, test } from '@playwright/test';
import { installFakeGoogleBooks } from './fakeGoogleBooks';

/**
 * "Read a sample" must open without a wait, and must cost nothing to a reader who never opens it.
 * Google's viewer library is replaced by a fake (see fakeGoogleBooks.ts), so these tests never
 * touch the network and never fetch a publisher's pages.
 */

/** A seeded book with `preview_isbns` (data/books.json). */
const BOOK_WITH_SAMPLE = 78;
/** A seeded book with no previewable edition. */
const BOOK_WITHOUT_SAMPLE = 72;

const sampleButton = 'Read a sample';

test('a book page asks Google for nothing until the reader is wanted', async ({ page }) => {
  const google = await installFakeGoogleBooks(page);
  await page.goto(`/books/${BOOK_WITH_SAMPLE}`);
  await expect(page.getByRole('button', { name: sampleButton })).toBeVisible();
  await page.waitForTimeout(1500);
  expect(google.jsapiRequests()).toBe(0);
});

test('hovering the button loads the viewer before any click', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'touch devices have no hover; the pointerdown test covers them');
  const google = await installFakeGoogleBooks(page);
  await page.goto(`/books/${BOOK_WITH_SAMPLE}`);
  await page.getByRole('button', { name: sampleButton }).hover();
  await expect.poll(google.jsapiRequests).toBe(1);
});

test('a pointer landing on the button warms it before the click', async ({ page }) => {
  const google = await installFakeGoogleBooks(page);
  await page.goto(`/books/${BOOK_WITH_SAMPLE}`);
  await page.getByRole('button', { name: sampleButton }).dispatchEvent('pointerdown');
  await expect.poll(google.jsapiRequests).toBe(1);
});

test('focusing the button by keyboard warms it too', async ({ page }) => {
  const google = await installFakeGoogleBooks(page);
  await page.goto(`/books/${BOOK_WITH_SAMPLE}`);
  await page.getByRole('button', { name: sampleButton }).focus();
  await expect.poll(google.jsapiRequests).toBe(1);
});

test('a book with no sample warms nothing', async ({ page }) => {
  const google = await installFakeGoogleBooks(page);
  await page.goto(`/books/${BOOK_WITHOUT_SAMPLE}`);
  await expect(page.getByText('No free sample for this book')).toBeVisible();
  await page.waitForTimeout(1500);
  expect(google.jsapiRequests()).toBe(0);
});

test('after warming, the click opens page 1 with no loading state', async ({ page }) => {
  await installFakeGoogleBooks(page, { delayMs: 300 });
  await page.goto(`/books/${BOOK_WITH_SAMPLE}`);
  const btn = page.getByRole('button', { name: sampleButton });
  await btn.focus();
  await expect.poll(() => page.locator('.pageImageDisplay img').count()).toBeGreaterThan(0);
  await btn.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByText('Opening the sample…')).toHaveCount(0);
  await expect(page.getByText('Free sample · page 1')).toBeVisible();
});

test('clicking with no prior intent still opens the reader', async ({ page }) => {
  await installFakeGoogleBooks(page);
  await page.goto(`/books/${BOOK_WITH_SAMPLE}`);
  // A real click moves the pointer onto the button first, which warms it. Dispatching the click on
  // its own is the only way to land one with no intent event before it.
  await page.getByRole('button', { name: sampleButton }).dispatchEvent('click');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByText('Free sample · page 1')).toBeVisible();
});

test('the parked reader ignores the keyboard and the tab order', async ({ page }) => {
  await installFakeGoogleBooks(page);
  await page.goto(`/books/${BOOK_WITH_SAMPLE}`);
  const btn = page.getByRole('button', { name: sampleButton });
  await btn.focus();
  await expect.poll(() => page.locator('.pageImageDisplay img').count()).toBeGreaterThan(0);

  // The parked reader is out of reach: no page turns, no focusable controls.
  await expect(page.getByRole('button', { name: 'Next page' })).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');

  await btn.click();
  await expect(page.getByText('Free sample · page 1')).toBeVisible();
});

test('closing and re-opening shows page 1 again', async ({ page }) => {
  const google = await installFakeGoogleBooks(page);
  await page.goto(`/books/${BOOK_WITH_SAMPLE}`);
  const btn = page.getByRole('button', { name: sampleButton });
  await btn.click();
  await expect(page.getByText('Free sample · page 1')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await btn.click();
  await expect(page.getByText('Free sample · page 1')).toBeVisible();
  expect(google.jsapiRequests()).toBe(1);
});

test('a click that beats page 1 shows the cover, not an empty frame', async ({ page }) => {
  await installFakeGoogleBooks(page, { delayMs: 4000 });
  await page.goto(`/books/${BOOK_WITH_SAMPLE}`);
  await page.getByRole('button', { name: sampleButton }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const cover = dialog.getByRole('img', { name: /^Cover of / });
  await expect(cover).toBeVisible();
  // In the page's own footprint: a cover stretched across the reader reads as a broken page.
  const box = await cover.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width / box!.height).toBeCloseTo(2 / 3, 1);
  await expect(page.getByText('Free sample · page 1')).toBeVisible({ timeout: 15000 });
  await expect(cover).toHaveCount(0);
});

test('a viewer that never loads keeps the error state and its Retry', async ({ page }) => {
  await installFakeGoogleBooks(page, { fail: true });
  await page.goto(`/books/${BOOK_WITH_SAMPLE}`);
  await page.getByRole('button', { name: sampleButton }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Check your connection and try again')).toBeVisible();
  // The cover stands in for a page that is still coming, not for one that never will.
  await expect(dialog.getByRole('img', { name: /^Cover of / })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Try again' })).toBeEnabled();
});
