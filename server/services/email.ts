import { appendFileSync } from 'node:fs';
import nodemailer, { type Transporter } from 'nodemailer';
import { getEnv } from '../env';
import { AppError } from '../errors';
import { OTP_TTL_SEC } from './otp';

let transporter: Transporter | undefined;

/** One Gmail SMTP connection setup, reused for every email (GMAIL_USER + a Google App Password). */
function gmail(): Transporter {
  const env = getEnv();
  transporter ??= nodemailer.createTransport({
    service: 'gmail',
    auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD },
  });
  return transporter;
}

/**
 * Sends the OTP email from the server through Gmail (Nodemailer), so the password and the code
 * never reach the browser. In EMAIL_MODE=console (local only) the code is printed in the API terminal instead.
 */
export async function sendOtpEmail(to: string, otp: string): Promise<void> {
  const env = getEnv();
  const minutes = OTP_TTL_SEC / 60;

  if (env.EMAIL_MODE === 'console') {
    console.log(`\n[email:console] OTP for ${to}: ${otp}  (valid ${minutes} min)\n`);
    // Local E2E tests read the code from this file (console mode is refused on Vercel).
    if (process.env.EMAIL_CONSOLE_FILE) appendFileSync(process.env.EMAIL_CONSOLE_FILE, `${to} ${otp}\n`);
    return;
  }

  try {
    await gmail().sendMail({
      from: `"E-Bookstore Pro" <${env.GMAIL_USER}>`,
      to,
      subject: `${otp} is your E-Bookstore Pro code`,
      text: `Your E-Bookstore Pro verification code is ${otp}.\n\nIt expires in ${minutes} minutes. If you didn't try to sign up, you can ignore this email.`,
      html: `<div style="font-family:Arial,sans-serif;font-size:16px;color:#1f1b16;line-height:1.5">
  <p>Your E-Bookstore Pro verification code is:</p>
  <p style="font-size:32px;font-weight:bold;letter-spacing:6px;margin:16px 0">${otp}</p>
  <p>It expires in ${minutes} minutes. If you didn't try to sign up, you can ignore this email.</p>
</div>`,
    });
  } catch (err) {
    console.error('[email] Gmail SMTP failed:', err instanceof Error ? err.message : err);
    throw new AppError(502, 'EMAIL_SEND_FAILED', 'We could not send the email. Please try again in a moment.');
  }
}
