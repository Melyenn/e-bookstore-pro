import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * The minimum demo scenario (REQUIREMENTS §8, steps 1–10) end to end against the running app.
 * Requires `npm run dev:e2e` (console OTP written to .e2e/otp.log, mock payments).
 */

const OTP_FILE = process.env.E2E_OTP_FILE ?? join(__dirname, '../../.e2e/otp.log');

function latestOtp(email: string): string {
  const lines = readFileSync(OTP_FILE, 'utf8').trim().split('\n');
  const line = [...lines].reverse().find((l) => l.startsWith(`${email} `));
  if (!line) throw new Error(`No OTP logged for ${email}`);
  return line.split(' ')[1];
}

async function waitForOtp(email: string): Promise<string> {
  await expect.poll(() => {
    try {
      return latestOtp(email);
    } catch {
      return '';
    }
  }).toMatch(/^\d{6}$/);
  return latestOtp(email);
}

const isMobile = (page: Page) => (page.viewportSize()?.width ?? 1280) < 768;
const catalogGrid = (page: Page) => page.getByRole('region', { name: 'Book catalog' });
const searchBox = (page: Page) => page.locator(isMobile(page) ? '#mobile-search' : '#header-search');

async function typeOtp(page: Page, code: string) {
  await page.getByLabel('Digit 1').click();
  await page.keyboard.type(code);
}

test('guest browses, signs up with OTP, fills the cart and pays', async ({ page }) => {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e4)}@example.de`;
  const password = 'reading-is-fun';

  // 1. Catalog grid with euro prices; page 2 and back.
  await page.goto('/books');
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(12);
  await expect(page.getByText(/\d+,\d{2}\s€/).first()).toBeVisible();
  const firstTitle = await catalogGrid(page).getByRole('heading').first().textContent();
  await page.getByRole('button', { name: /^(Next|Page 2)$/ }).first().click();
  await expect(page).toHaveURL(/page=2/);
  await expect(catalogGrid(page).getByRole('heading').first()).not.toHaveText(firstTitle!);
  await page.getByRole('button', { name: 'Previous' }).click();
  await expect(catalogGrid(page).getByRole('heading').first()).toHaveText(firstTitle!);

  // 2. Genre filters, search inside a filter, empty state.
  await page.getByRole('button', { name: 'German Literature', exact: true }).click();
  await expect(page).toHaveURL(/genre=German\+Literature|genre=German%20Literature/);
  await expect(catalogGrid(page).getByRole('heading', { name: 'Faust', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Fantasy', exact: true }).click();
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(4);
  await searchBox(page).fill('HOB');
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(1);
  await expect(page).toHaveURL(/q=HOB/);
  await searchBox(page).fill('dragonz');
  await expect(page.getByRole('heading', { name: "No books match 'dragonz' in Fantasy" })).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(4);

  // 3. Guest adds to cart → sent to sign-up, with the book named in the banner.
  await page.getByRole('button', { name: 'Add The Hobbit to cart' }).click();
  await expect(page).toHaveURL(/\/signup\?returnTo=/);
  await expect(page.getByText("to add 'The Hobbit' to your cart")).toBeVisible();

  // 4. Email + password → Send code.
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Send verification code' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  const otp = await waitForOtp(email);

  // 5. Wrong code is rejected, then the right one.
  const wrong = otp === '000000' ? '111111' : '000000';
  await typeOtp(page, wrong);
  await page.getByRole('button', { name: 'Verify and continue' }).click();
  await expect(page.getByRole('alert')).toContainText('Incorrect code. 4 attempts left.');
  await typeOtp(page, otp);
  await page.getByRole('button', { name: 'Verify and continue' }).click();

  // 6. Back on the filtered catalog, logged in, with the book in the cart.
  await expect(page).toHaveURL(/\/books\?genre=Fantasy/);
  await expect(page.getByRole('link', { name: 'Cart with 1 item' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'The Hobbit is in your cart. View cart' })).toBeVisible();

  // 7. Add a second book, raise a quantity to 2, totals update.
  await page.getByRole('button', { name: 'Add Piranesi to cart' }).click();
  await expect(page.getByRole('link', { name: 'Cart with 2 items' })).toBeVisible();
  await page.getByRole('link', { name: 'Cart with 2 items' }).click();
  await expect(page.getByRole('heading', { name: 'Your cart (2 books)' })).toBeVisible();
  await expect(page.getByTestId('cart-total')).toHaveText(/26,98\s€/); // 12,99 + 13,99
  await page.getByRole('button', { name: 'Increase quantity of The Hobbit' }).click();
  await expect(page.getByTestId('cart-total')).toHaveText(/39,97\s€/);
  await expect(page.getByRole('heading', { name: 'Your cart (3 books)' })).toBeVisible();

  // Cart survives a refresh.
  await page.reload();
  await expect(page.getByTestId('cart-total')).toHaveText(/39,97\s€/);

  // 8. Checkout: server-computed total; decline card keeps the cart, then pay.
  await page.getByRole('button', { name: 'Go to checkout' }).click();
  await expect(page.getByTestId('checkout-total')).toHaveText(/39,97\s€/);
  await page.getByLabel('Card number').fill('4000 0000 0000 0002');
  await page.getByLabel('Expiry date').fill('1230');
  await page.getByLabel('CVC').fill('123');
  await page.getByRole('button', { name: /Pay 39,97\s€/ }).click();
  await expect(page.getByRole('alert')).toContainText('Your card was declined');
  await expect(page.getByRole('link', { name: 'Cart with 3 items' })).toBeVisible();
  await page.getByLabel('Card number').fill('4242 4242 4242 4242');
  await page.getByRole('button', { name: /Pay 39,97\s€/ }).click();

  // 9. Success screen, cart emptied.
  await expect(page).toHaveURL(/\/checkout\/success/);
  await expect(page.getByRole('heading', { name: 'Thank you, your payment was successful' })).toBeVisible();
  await expect(page.getByText(/We received 39,97\s€/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cart with 0 items' })).toBeVisible();

  // 10. Log out, log back in.
  await page.getByRole('button', { name: /Log out/ }).first().click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/cart');
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fcart/);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();
});

test('protected pages redirect guests to login', async ({ page }) => {
  for (const path of ['/cart', '/checkout']) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/login\\?returnTo=${encodeURIComponent(path)}`));
  }
});

test('login rejects a wrong password with a readable message', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email address').fill('nobody@example.de');
  await page.getByLabel('Password', { exact: true }).fill('wrong-password');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Email or password is incorrect.');
});

test('catalog shows the error state with Retry when the API fails', async ({ page }) => {
  let fail = true;
  await page.route(/\/api\/books\?/, (route) => (fail ? route.abort() : route.continue()));
  await page.goto('/books');
  await expect(page.getByRole('heading', { name: "We couldn't load the books" })).toBeVisible({ timeout: 20_000 });
  fail = false;
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(12);
});

test('no horizontal scrolling on key screens', async ({ page }) => {
  for (const path of ['/', '/books', '/books?genre=Fantasy&q=zzz', '/signup', '/login']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
  }
});
