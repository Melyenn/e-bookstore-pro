import { defineConfig, devices } from '@playwright/test';

/**
 * E2E tests drive the real app (Vite + Express + MongoDB) in local mode:
 * EMAIL_MODE=console with EMAIL_CONSOLE_FILE so the test can read the OTP, and mock payments
 * (no Stripe keys). Start the app with `npm run dev:e2e`, then run `npm run test:e2e`.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 5'], viewport: { width: 375, height: 812 } } },
  ],
});
