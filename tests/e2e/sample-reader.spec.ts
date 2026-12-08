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
