import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * The minimum demo scenario (REQUIREMENTS §8, steps 1–10) end to end against the running app.
 * Requires `npm run dev:e2e` (console OTP written to .e2e/otp.log; checkout is a demo card form).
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

/** The delivery address as the checkout, success screen and order history all write it back. */
const DELIVER_TO = 'Mary Nguyen · 0901234567 · 123 Nguyen Hue, Quan 1, TP. Ho Chi Minh';

const isMobile = (page: Page) => (page.viewportSize()?.width ?? 1280) < 768;

/** The account link is a person icon at every width. */
async function openAccount(page: Page) {
  await page.getByRole('link', { name: /Your account/ }).click();
}

/** Phones have no room for a Log out control in the header: it lives on the account page. */
async function logOut(page: Page) {
  if (isMobile(page)) await openAccount(page);
  await page.getByRole('button', { name: /Log out/ }).first().click();
}
/** Fantasy: Onyx Storm, Fourth Wing, Iron Flame, Quicksilver, The Midnight Library, The House in the Cerulean Sea, A Court of Thorns and Roses. */
const FANTASY_COUNT = 7;
const catalogGrid = (page: Page) => page.getByRole('region', { name: 'Book catalog' });
const searchBox = (page: Page) => page.locator(isMobile(page) ? '#mobile-search' : '#header-search');

/** Phones keep the filter column behind a "Filters" button. */
async function openFilters(page: Page) {
  if (isMobile(page)) await page.getByRole('button', { name: /^Filters/ }).click();
}
async function closeFilters(page: Page) {
  if (isMobile(page)) await page.getByRole('button', { name: /^Show \d+ books?$/ }).click();
}
const genreBox = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true });

async function typeOtp(page: Page, code: string) {
  await page.getByLabel('Digit 1').click();
  await page.keyboard.type(code);
}

test('guest browses, signs up with OTP, fills the cart and pays', async ({ page }) => {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e4)}@example.de`;
  const password = 'reading-is-fun';

  // 1. Catalog grid with euro prices; page 2 and back.
  await page.goto('/books');
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(10);
  await expect(page.getByText(/\d+,\d{2}\s€/).first()).toBeVisible();
  const firstTitle = await catalogGrid(page).getByRole('heading').first().textContent();
  await page.getByRole('button', { name: /^(Next|Page 2)$/ }).first().click();
  await expect(page).toHaveURL(/page=2/);
  await expect(catalogGrid(page).getByRole('heading').first()).not.toHaveText(firstTitle!);
  await page.getByRole('button', { name: 'Previous' }).click();
  await expect(catalogGrid(page).getByRole('heading').first()).toHaveText(firstTitle!);

  // 2. Genre filters (several at once), search inside a filter, search scope, empty state.
  await openFilters(page);
  await page.getByRole('button', { name: /^Show all \d+ genres$/ }).click();
  await genreBox(page, 'Horror').check();
  await expect(page).toHaveURL(/genre=Horror/);
  await expect(catalogGrid(page).getByRole('heading', { name: 'Hidden Pictures', exact: true })).toBeVisible();
  await genreBox(page, 'Fantasy').check();
  await expect(page.getByRole('button', { name: 'Remove filter Fantasy' })).toBeVisible();
  await expect(catalogGrid(page).getByRole('heading', { name: 'Fourth Wing', exact: true })).toBeVisible();
  await expect(catalogGrid(page).getByRole('heading', { name: 'Hidden Pictures', exact: true })).toBeVisible();
  await genreBox(page, 'Horror').uncheck();
  await closeFilters(page);
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(FANTASY_COUNT);
  await expect(page.getByText(`${FANTASY_COUNT} results`, { exact: true })).toBeVisible();
  await searchBox(page).fill('WING');
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(1);
  await expect(page.getByText('1 result', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/q=WING/);
  await page.getByRole('radio', { name: 'Author' }).click();
  await expect(page).toHaveURL(/in=author/);
  await expect(page.getByRole('heading', { name: "No books match 'WING' in Fantasy" })).toBeVisible();
  await expect(page.getByText('0 results', { exact: true })).toBeVisible();
  await page.getByRole('radio', { name: 'Title' }).click();
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(1);
  await page.getByRole('radio', { name: 'All' }).click();
  await searchBox(page).fill('dragonz');
  await expect(page.getByRole('heading', { name: "No books match 'dragonz' in Fantasy" })).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(FANTASY_COUNT);

  // 3. Guest adds to cart → sent to sign-up, with the book named in the banner.
  await page.getByRole('button', { name: 'Add Fourth Wing to cart' }).click();
  await expect(page).toHaveURL(/\/signup\?returnTo=/);
  await expect(page.getByText("to add 'Fourth Wing' to your cart")).toBeVisible();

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
  await expect(page.getByRole('group', { name: 'Quantity of Fourth Wing in your cart' })).toContainText('1');

  // 7. The card turns into a − n + stepper: add a second book, step it up and back down.
  await page.getByRole('button', { name: 'Add Onyx Storm to cart' }).click();
  await expect(page.getByRole('link', { name: 'Cart with 2 items' })).toBeVisible();
  await page.getByRole('button', { name: 'Increase quantity of Onyx Storm' }).click();
  await expect(page.getByRole('group', { name: 'Quantity of Onyx Storm in your cart' })).toContainText('2');
  await expect(page.getByRole('link', { name: 'Cart with 3 items' })).toBeVisible();
  await page.getByRole('button', { name: 'Decrease quantity of Onyx Storm' }).click();
  await expect(page.getByRole('link', { name: 'Cart with 2 items' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove Onyx Storm from cart' })).toBeVisible();
  await page.getByRole('link', { name: 'Cart with 2 items' }).click();
  await expect(page.getByRole('heading', { name: 'Your cart (2 books)' })).toBeVisible();
  await expect(page.getByTestId('cart-total')).toHaveText(/27,98\s€/); // 12,99 + 14,99
  await page.getByRole('button', { name: 'Increase quantity of Fourth Wing' }).click();
  await expect(page.getByTestId('cart-total')).toHaveText(/40,97\s€/);
  await expect(page.getByRole('heading', { name: 'Your cart (3 books)' })).toBeVisible();

  // Cart survives a refresh.
  await page.reload();
  await expect(page.getByTestId('cart-total')).toHaveText(/40,97\s€/);
  // At 1 copy the minus is not disabled: it would take the book out of the cart (quantity → 0).
  await expect(page.getByRole('button', { name: 'Remove Onyx Storm from cart' }).first()).toBeEnabled();

  // 8. Checkout step 1 — delivery: the address is checked here and the server prices the delivery.
  await page.getByRole('button', { name: 'Go to checkout' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Delivery' })).toBeVisible();
  // Over 20 €, so standard delivery is free and the total is still the cart total.
  await expect(page.getByTestId('checkout-total')).toHaveText(/40,97\s€/);
  await expect(page.getByRole('radio', { name: /Standard delivery/ })).toBeChecked();

  // Three fields, and a number nobody could call is caught before any payment.
  const phoneError = 'A phone number is 8 to 15 digits, e.g. 0123456789.';
  await page.getByLabel('Full name').fill('Mary Nguyen');
  await page.getByLabel('Address', { exact: true }).fill('123 Nguyen Hue, Quan 1, TP. Ho Chi Minh');
  // The phone field keeps digits only, so "+84 90" never even lands in it.
  await page.getByLabel('Phone number').fill('+84 90');
  await expect(page.getByLabel('Phone number')).toHaveValue('8490');
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(page.getByText(phoneError)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Delivery' })).toBeVisible(); // still here
  await page.getByLabel('Phone number').fill('0901234567');
  // The message goes as soon as the number is long enough.
  await expect(page.getByText(phoneError)).toBeHidden();

  // Express is never free: picking it re-prices the order on the server.
  await page.getByRole('radio', { name: /Express delivery/ }).check();
  await expect(page.getByTestId('checkout-total')).toHaveText(/46,96\s€/); // 40,97 + 5,99
  await page.getByRole('radio', { name: /Standard delivery/ }).check();
  await expect(page.getByTestId('checkout-total')).toHaveText(/40,97\s€/);

  // 8b. Checkout step 2 — payment: the address is shown back, decline keeps the cart, then pay.
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Payment' })).toBeVisible();
  await expect(page.getByText(DELIVER_TO)).toBeVisible();

  // 8c. Leaving now would lose the details that have not been sent yet, so we ask first.
  const leaveWarning = page.getByRole('dialog', { name: 'Leave without finishing your order?' });
  await page.getByRole('link', { name: '← Back to cart' }).click();
  await expect(leaveWarning).toBeVisible();
  await page.getByRole('button', { name: 'Stay on this page' }).click();
  await expect(leaveWarning).toBeHidden();
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.getByText(DELIVER_TO)).toBeVisible(); // nothing was lost

  await page.getByLabel('Card number').fill('4000 0000 0000 0002');
  await page.getByLabel('Expiry date').fill('1230');
  await page.getByLabel('CVC').fill('123');
  await page.getByRole('button', { name: /Pay 40,97\s€/ }).click();
  await expect(page.getByRole('alert')).toContainText('Your card was declined');
  await expect(page.getByRole('link', { name: 'Cart with 3 items' })).toBeVisible();
  await page.getByLabel('Card number').fill('4242 4242 4242 4242');
  await page.getByRole('button', { name: /Pay 40,97\s€/ }).click();

  // 9. Success screen, cart emptied.
  await expect(page).toHaveURL(/\/checkout\/success/);
  await expect(page.getByRole('heading', { name: 'Thank you, your payment was successful' })).toBeVisible();
  await expect(page.getByText(/We received 40,97\s€/)).toBeVisible();
  await expect(page.getByText(`On its way to ${DELIVER_TO}`)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cart with 0 items' })).toBeVisible();
  const reference = (await page.getByText(/^Order reference: EB-/).textContent())!.replace('Order reference: ', '');

  // 9b. The order is listed on "Your orders" with the same reference and total.
  await page.getByRole('link', { name: 'View your orders' }).click();
  await expect(page).toHaveURL(/\/orders$/);
  const order = page.getByRole('article', { name: `Order ${reference}` });
  await expect(order).toBeVisible();
  await expect(order.getByLabel(/^Total 40,97\s€$/)).toBeVisible();
  await expect(order).toContainText('Standard delivery · Free');
  await expect(order).toContainText(DELIVER_TO);
  await expect(page.getByText('1 order, newest first')).toBeVisible();

  // 10. Log out, log back in.
  await logOut(page);
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/cart');
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fcart/);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();

  // 10b. Rate a book: the stars are saved and counted once (ratings come only from readers).
  await page.goto('/books/74-fourth-wing');
  const ratings = page.getByRole('region', { name: 'Ratings' });
  await expect(ratings.getByRole('radio', { name: /^4 stars/ })).toBeVisible();
  const summaryText = (await ratings.textContent()) ?? '';
  const countBefore = /No ratings yet/.test(summaryText) ? 0 : Number(summaryText.match(/· ([\d.]+) ratings?/)![1].replace(/\./g, ''));
  const afterOne = `${(countBefore + 1).toLocaleString('de-DE')} ${countBefore + 1 === 1 ? 'rating' : 'ratings'}`;
  await ratings.getByRole('radio', { name: /^4 stars/ }).click();
  await expect(page.getByText('You rated this 4 stars · click a star to change it')).toBeVisible();
  await expect(ratings).toContainText(afterOne);
  await ratings.getByRole('radio', { name: /^5 stars/ }).click(); // change it: still counted once
  await expect(page.getByText('You rated this 5 stars · click a star to change it')).toBeVisible();
  await expect(ratings).toContainText(afterOne);
  await page.reload();
  await expect(page.getByRole('radio', { name: /^5 stars/ })).toHaveAttribute('aria-checked', 'true');

  // 11. Buy now pays for that one book only: the cart is neither charged nor changed.
  await page.goto('/books/74-fourth-wing');
  await page.getByRole('button', { name: 'Add Fourth Wing to cart' }).click();
  await expect(page.getByRole('link', { name: 'Cart with 1 item' })).toBeVisible();
  await page.goto('/books/99-the-hunger-games');
  await page.getByRole('button', { name: 'Buy The Hunger Games now' }).click();
  await expect(page).toHaveURL(/\/checkout\?buy=99$/);
  const summary = page.getByRole('complementary', { name: 'Order summary' });
  await expect(summary).toContainText('The Hunger Games');
  await expect(summary).not.toContainText('Fourth Wing');
  // The address from the first order is remembered, so this checkout opens straight on payment…
  await expect(page.getByRole('heading', { level: 1, name: 'Payment' })).toBeVisible();
  await expect(page.getByText(DELIVER_TO)).toBeVisible();
  // …and since it is already saved, leaving loses nothing and nobody is asked anything.
  await page.getByRole('link', { name: '← Back to book' }).click();
  await expect(page).toHaveURL(/\/books\/99-the-hunger-games$/);
  await page.getByRole('button', { name: 'Buy The Hunger Games now' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Payment' })).toBeVisible();
  // …and under 20 € standard delivery is charged: 9,99 + 2,99.
  await expect(page.getByTestId('checkout-total')).toHaveText(/12,98\s€/);
  await page.getByLabel('Card number').fill('4242 4242 4242 4242');
  await page.getByLabel('Expiry date').fill('1230');
  await page.getByLabel('CVC').fill('123');
  await page.getByRole('button', { name: /Pay 12,98\s€/ }).click();
  await expect(page).toHaveURL(/\/checkout\/success/);
  await expect(page.getByRole('link', { name: 'Cart with 1 item' })).toBeVisible(); // Fourth Wing is still there

  // 12. What we kept is the reader's to see and delete, on their own account page.
  await openAccount(page);
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByText(DELIVER_TO)).toBeVisible();
  await page.getByRole('button', { name: 'Delete address' }).click();
  await expect(page.getByText(/Nothing saved yet/)).toBeVisible();

  // 13. With nothing kept, checkout asks again — and unticking the box keeps nothing at all.
  await page.goto('/checkout?buy=99');
  await expect(page.getByRole('heading', { level: 1, name: 'Delivery' })).toBeVisible();
  await expect(page.getByLabel('Full name')).toHaveValue('');
  const remember = page.getByRole('checkbox', { name: /Save this address for next time/ });
  await expect(remember).toBeChecked(); // offered, not forced
  await remember.uncheck();
  await page.getByLabel('Full name').fill('Mary Nguyen');
  await page.getByLabel('Phone number').fill('0901234567');
  await page.getByLabel('Address', { exact: true }).fill('123 Nguyen Hue, Quan 1, TP. Ho Chi Minh');
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await page.getByLabel('Card number').fill('4242 4242 4242 4242');
  await page.getByLabel('Expiry date').fill('1230');
  await page.getByLabel('CVC').fill('123');
  await page.getByRole('button', { name: /Pay 12,98\s€/ }).click();
  await expect(page).toHaveURL(/\/checkout\/success/);
  await openAccount(page);
  await expect(page.getByText(/you asked us not to keep your address/)).toBeVisible();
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
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(10);
});

test('no horizontal scrolling on key screens', async ({ page }) => {
  for (const path of ['/', '/books', '/books?genre=Fantasy&q=zzz', '/signup', '/login']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
  }
});

test('changing a filter mid-list brings the first result back into view', async ({ page }) => {
  await page.goto('/books');
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(10);
  // Scroll to the pagination at the bottom of the list.
  await page.getByRole('navigation', { name: 'Catalog pagination' }).scrollIntoViewIfNeeded();
  await expect(catalogGrid(page).getByRole('article').first()).not.toBeInViewport();

  await openFilters(page);
  await page.getByRole('checkbox', { name: 'Bestsellers only' }).check();
  await closeFilters(page);
  await expect(page).toHaveURL(/bestseller=true/);
  await expect(page.getByText(/^\d+ of \d+ books?$/)).toBeInViewport();
  await expect(catalogGrid(page).getByRole('article').first()).toBeInViewport({ ratio: 0.3 });

  // Sorting is a new result set too.
  await page.mouse.wheel(0, 2000);
  if (isMobile(page)) await pickMobileSort(page, 'Price: low to high');
  else await page.getByRole('radio', { name: 'Price: low to high' }).click();
  await expect(page).toHaveURL(/sort=price_asc/);
  await expect(catalogGrid(page).getByRole('article').first()).toBeInViewport({ ratio: 0.3 });
});

/** Phones: open the sort menu under its icon button and pick an option. */
async function pickMobileSort(page: Page, label: string) {
  await page.getByRole('button', { name: /^Sort by:/ }).click();
  await page.getByRole('menuitemradio', { name: label }).click();
}

test('sort: Popular by default; Price flips between low→high and high→low', async ({ page }) => {
  await page.goto('/books');
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(10);
  const prices = async () =>
    (await catalogGrid(page).getByText(/^\d+,\d{2}\s€$/).allTextContents()).map((t) => Number(t.replace(/[^\d,]/g, '').replace(',', '.')));
  // Popular first: bestsellers lead the list.
  await expect(catalogGrid(page).getByRole('article').first().getByText('Bestseller')).toBeVisible();

  if (isMobile(page)) await pickMobileSort(page, 'Price: low to high');
  else await page.getByRole('radio', { name: 'Price: low to high' }).click();
  await expect(page).toHaveURL(/sort=price_asc/);
  await expect.poll(async () => { const p = await prices(); return p.join() === [...p].sort((a, b) => a - b).join() && p[0] < p[p.length - 1]; }).toBe(true);

  if (isMobile(page)) await pickMobileSort(page, 'Price: high to low');
  else await page.getByRole('radio', { name: 'Price: low to high' }).click(); // same button again → reverse
  await expect(page).toHaveURL(/sort=price_desc/);
  await expect.poll(async () => { const p = await prices(); return p.join() === [...p].sort((a, b) => b - a).join() && p[0] > p[p.length - 1]; }).toBe(true);
});

test('books per page: 10 by default; a dropdown under its button offers 5, 10, 15, 20; kept in the URL, back to page 1', async ({ page }) => {
  await page.goto('/books?page=2');
  const total = Number((await page.getByText(/^\d+ of \d+ books?$/).textContent())!.match(/of (\d+)/)![1]);
  const trigger = page.getByRole('button', { name: /^Books per page:/ });
  await expect(trigger).toHaveAccessibleName('Books per page: 10');

  const pick = async (n: number) => {
    await trigger.click();
    const menu = page.getByRole('menu', { name: 'Books per page' });
    // The menu opens right under its button.
    const [t, m] = [await trigger.boundingBox(), await menu.boundingBox()];
    expect(m!.y).toBeGreaterThanOrEqual(t!.y + t!.height);
    expect(Math.abs(m!.x + m!.width - (t!.x + t!.width))).toBeLessThan(2);
    await menu.getByRole('menuitemradio', { name: String(n), exact: true }).click();
  };

  await pick(20);
  await expect(page).toHaveURL(/limit=20/);
  await expect(page).not.toHaveURL(/page=2/);
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(Math.min(20, total));

  await pick(5);
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(Math.min(5, total));

  await pick(10);
  await expect(page).not.toHaveURL(/limit=/);
  await expect(catalogGrid(page).getByRole('article')).toHaveCount(Math.min(10, total));
});

test('book page: open from the catalog, read details, related books, clean URLs', async ({ page }) => {
  await page.goto('/books?genre=Fantasy');
  await catalogGrid(page).getByRole('link', { name: 'Fourth Wing', exact: true }).click();
  await expect(page).toHaveURL(/\/books\/74-fourth-wing$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Fourth Wing' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Rebecca Yarros' }).first()).toBeVisible();
  await expect(page.getByRole('img', { name: 'Cover of Fourth Wing by Rebecca Yarros' })).toBeVisible();
  await expect(page.getByText('Published May 2, 2023').first()).toBeVisible();
  await expect(page.getByText('#3 most read on Goodreads in 2025')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'About this book' })).toBeVisible();
  await expect(page.getByText(/Violet Sorrengail/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'More by Rebecca Yarros' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'More in Fantasy' })).toBeVisible();
  await expect(page).toHaveTitle(/Fourth Wing by Rebecca Yarros/);

  // Breadcrumb back to the genre.
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Fantasy' }).click();
  await expect(page).toHaveURL(/\/books\?genre=Fantasy$/);

  // Bare id → canonical slug; unknown id → not-found page.
  await page.goto('/books/74');
  await expect(page).toHaveURL(/\/books\/74-fourth-wing$/);
  await page.goto('/books/9999-nope');
  await expect(page.getByRole('heading', { name: 'This page is not on our shelves' })).toBeVisible();

  // Guests who add from the book page are sent to sign up, and come back here afterwards.
  await page.goto('/books/81-quicksilver');
  await page.getByRole('button', { name: 'Add Quicksilver to cart' }).click();
  await expect(page).toHaveURL(/\/signup\?returnTo=%2Fbooks%2F81-quicksilver/);
});

test('swipeable rows show fades and ‹ › buttons only where there is more to see', async ({ page }) => {
  await page.goto('/');
  const shelf = page.locator('section[aria-labelledby="bestsellers-title"]');
  await shelf.getByRole('article').first().waitFor();
  const left = page.getByRole('button', { name: 'Scroll bestsellers left' });
  const right = page.getByRole('button', { name: 'Scroll bestsellers right' });
  if (!isMobile(page)) {
    // Desktop lays the shelf out as a grid: nothing to scroll, so no buttons.
    await expect(left).toHaveCount(0);
    await expect(right).toHaveCount(0);
    return;
  }
  await expect(left).toHaveCount(0);
  await expect(right).toBeVisible();
  await right.click();
  await expect(left).toBeVisible();
  // Let each smooth scroll settle before deciding whether there is more to see.
  for (let i = 0; i < 8; i++) {
    await page.waitForTimeout(600);
    if (!(await right.count())) break;
    await right.click();
  }
  await expect(right).toHaveCount(0);
  await left.click();
  await expect(right).toBeVisible();
});

test('Buy now: guests sign up and land on a checkout for that one book', async ({ page }) => {
  await page.goto('/books/81-quicksilver');
  await expect(page.getByRole('button', { name: 'Add Quicksilver to cart' })).toBeVisible();
  await page.getByRole('button', { name: 'Buy Quicksilver now' }).click();
  // Straight to a one-book checkout after sign-up; nothing is put in the cart.
  await expect(page).toHaveURL(/\/signup\?returnTo=%2Fcheckout%3Fbuy%3D81$/);
});

test('every Add to cart has a Buy now next to it, at the same height', async ({ page }) => {
  await page.goto('/books');
  const card = catalogGrid(page).getByRole('article').first();
  const add = card.getByRole('button', { name: /^Add .* to cart$/ });
  const buy = card.getByRole('button', { name: /^Buy .* now$/ });
  await expect(add).toBeVisible();
  await expect(buy).toBeVisible();
  expect((await add.boundingBox())!.height).toBe((await buy.boundingBox())!.height);

  await page.goto('/books/81-quicksilver');
  const addD = page.getByRole('button', { name: 'Add Quicksilver to cart' });
  const buyD = page.getByRole('button', { name: 'Buy Quicksilver now' });
  const [a, b] = [(await addD.boundingBox())!, (await buyD.boundingBox())!];
  expect(a.height).toBe(b.height);
  expect(a.width).toBe(b.width);

  await page.goto('/books/81-quicksilver');
  await expect(page.getByRole('link', { name: 'Log in to rate this book' })).toBeVisible();
});
