import { appendFileSync } from 'node:fs';
import { getEnv } from '../env';
import { AppError } from '../errors';
import { OTP_TTL_SEC } from './otp';

/**
 * Sends the OTP email through the EmailJS REST API from the server, with the private key
 * (accessToken), so neither the key nor the code ever reaches the browser.
 * In EMAIL_MODE=console (local only) the code is printed in the API terminal instead.
 */
export async function sendOtpEmail(to: string, otp: string): Promise<void> {
  const env = getEnv();
  if (env.EMAIL_MODE === 'console') {
    console.log(`\n[email:console] OTP for ${to}: ${otp}  (valid ${OTP_TTL_SEC / 60} min)\n`);
    // Local E2E tests read the code from this file (console mode is refused on Vercel).
    if (process.env.EMAIL_CONSOLE_FILE) appendFileSync(process.env.EMAIL_CONSOLE_FILE, `${to} ${otp}\n`);
    return;
  }
  let res: Response;
  try {
    res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: env.EMAILJS_SERVICE_ID,
        template_id: env.EMAILJS_TEMPLATE_ID,
        user_id: env.EMAILJS_PUBLIC_KEY,
        accessToken: env.EMAILJS_PRIVATE_KEY,
        template_params: { to_email: to, otp, expires_in_minutes: OTP_TTL_SEC / 60 },
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    console.error('[email] EmailJS request failed', err);
    throw new AppError(502, 'EMAIL_SEND_FAILED', 'We could not send the email. Please try again in a moment.');
  }
  if (!res.ok) {
    console.error('[email] EmailJS responded', res.status, await res.text().catch(() => ''));
    throw new AppError(502, 'EMAIL_SEND_FAILED', 'We could not send the email. Please try again in a moment.');
  }
}
