import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import * as authApi from '../../api/auth';
import { ApiError } from '../../api/client';
import { Alert } from '../../components/Alert';
import { PasswordField } from '../../components/PasswordField';
import { btn, focusRing, input, inputInvalid } from '../../components/ui';
import { withReturnTo } from '../../lib/returnTo';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { useAuth } from './AuthContext';
import { AuthLayout } from './AuthLayout';
import { OtpInput } from './OtpInput';
import { mmss, useCountdown } from './useCountdown';
import { useAuthRedirect } from './useAuthRedirect';

/** a***@example.de */
const maskEmail = (e: string) => e.replace(/^(.)[^@]*(@.*)$/, '$1***$2');

type Step = { name: 'account' } | { name: 'verify'; expiresAt: number; resendAt: number };

export function SignupPage() {
  const { signIn } = useAuth();
  const { returnTo } = useAuthRedirect();
  const [step, setStep] = useState<Step>({ name: 'account' });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  useDocumentTitle(step.name === 'account' ? 'Create account' : 'Verify email');

  return (
    <AuthLayout
      tagline={step.name === 'account' ? 'A quiet shelf of digital editions, ready whenever you are.' : 'One quick check and your reading list is yours.'}
      bannerVerb="Create an account"
    >
      {step.name === 'account' ? (
        <AccountStep
          email={email}
          password={password}
          setEmail={setEmail}
          setPassword={setPassword}
          returnTo={returnTo}
          onSent={(r) => setStep({ name: 'verify', expiresAt: Date.now() + r.expiresInSec * 1000, resendAt: Date.now() + r.resendAfterSec * 1000 })}
        />
      ) : (
        <VerifyStep
          email={email}
          password={password}
          expiresAt={step.expiresAt}
          resendAt={step.resendAt}
          onResent={(r) => setStep({ name: 'verify', expiresAt: Date.now() + r.expiresInSec * 1000, resendAt: Date.now() + r.resendAfterSec * 1000 })}
          onChangeEmail={() => setStep({ name: 'account' })}
          onVerified={signIn}
        />
      )}
    </AuthLayout>
  );
}

type OtpSent = { expiresInSec: number; resendAfterSec: number };

function AccountStep({
  email,
  password,
  setEmail,
  setPassword,
  returnTo,
  onSent,
}: {
  email: string;
  password: string;
  setEmail: (v: string) => void;
  setPassword: (v: string) => void;
  returnTo: string;
  onSent: (r: OtpSent) => void;
}) {
  const [error, setError] = useState<ApiError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const emailError = error && (error.code === 'EMAIL_TAKEN' || (error.code === 'VALIDATION_ERROR' && /email/i.test(error.message)));
  const tooShort = password.length > 0 && password.length < 8;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      onSent(await authApi.requestOtp(email.trim(), password));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'OTP_COOLDOWN') {
        // A code was sent moments ago (e.g. after "Change email" and back): go straight to the code step.
        const wait = Number(err.details.retryAfterSec) || 60;
        onSent({ expiresInSec: 300 - (60 - wait), resendAfterSec: wait });
        return;
      }
      setError(err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', 'Something went wrong. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md text-light-primary">Step 1 of 2 · Account</span>
        <h1 className="font-headline text-headline-md text-light-on-surface">Create your account</h1>
      </div>
      <form className="flex flex-col gap-gutter-md" onSubmit={onSubmit} noValidate>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="signup-email" className="font-label text-label-md text-light-on-surface">
            Email address
          </label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={emailError || undefined}
            aria-describedby={emailError ? 'email-error' : undefined}
            className={`${input} ${emailError ? inputInvalid : ''}`}
          />
          {emailError && (
            <Alert id="email-error">
              {error.code === 'EMAIL_TAKEN' ? (
                <>
                  This email already has an account.{' '}
                  <Link to={withReturnTo('/login', returnTo)} className={`font-bold underline underline-offset-4 hover:text-light-on-surface rounded-sm ${focusRing}`}>
                    Log in instead?
                  </Link>
                </>
              ) : (
                error.message
              )}
            </Alert>
          )}
        </div>
        <PasswordField id="signup-password" value={password} onChange={setPassword} autoComplete="new-password" hint="At least 8 characters" />
        {error && !emailError && <Alert>{error.message}</Alert>}
        <button type="submit" disabled={submitting || !email || password.length < 8} className={`${btn.primary} w-full mt-gutter-xs`}>
          {submitting ? 'Sending code…' : 'Send verification code'}
        </button>
        {tooShort && <span className="sr-only" aria-live="polite">Password needs at least 8 characters.</span>}
      </form>
      <div className="pt-gutter-sm border-t border-light-outline-variant text-center">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Already have an account?{' '}
          <Link to={withReturnTo('/login', returnTo)} className={`${btn.link} min-h-0`}>
            Log in
          </Link>
        </p>
      </div>
    </>
  );
}

function VerifyStep({
  email,
  password,
  expiresAt,
  resendAt,
  onResent,
  onChangeEmail,
  onVerified,
}: {
  email: string;
  password: string;
  expiresAt: number;
  resendAt: number;
  onResent: (r: OtpSent) => void;
  onChangeEmail: () => void;
  onVerified: (user: { id: string; email: string }) => void;
}) {
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<ApiError | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const expiresIn = useCountdown(expiresAt);
  const resendIn = useCountdown(resendAt);
  const expired = expiresIn === 0;
  const mustResend = expired || error?.code === 'OTP_TOO_MANY_ATTEMPTS' || error?.code === 'OTP_EXPIRED';

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (otp.length !== 6 || mustResend) return;
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      const { user } = await authApi.verifyOtp(email.trim(), otp);
      onVerified(user); // useAuthRedirect → returnTo; CartContext adds the pending book
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', 'Something went wrong. Please try again.'));
      setOtp('');
      setSubmitting(false);
    }
  }

  async function resend() {
    setError(null);
    setInfo(null);
    setResending(true);
    try {
      onResent(await authApi.requestOtp(email.trim(), password));
      setOtp('');
      setInfo('A new code is on its way.');
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', 'Something went wrong. Please try again.'));
    } finally {
      setResending(false);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md text-light-primary">Step 2 of 2 · Verify email</span>
        <h1 className="font-headline text-headline-md text-light-on-surface">Check your inbox</h1>
        <p className="font-body text-body-md text-light-on-surface-variant text-balance">
          We sent a 6-digit code to <span className="font-bold text-light-on-surface">{maskEmail(email.trim())}</span>{' '}
          <button type="button" onClick={onChangeEmail} className={`font-label text-label-md text-light-primary underline underline-offset-4 ml-1 hover:text-light-primary-container rounded-sm ${focusRing}`}>
            Change email
          </button>
        </p>
      </div>
      <form className="flex flex-col gap-gutter-md" onSubmit={onSubmit} noValidate>
        <fieldset className="flex flex-col gap-gutter-sm">
          <legend className="sr-only">6-digit verification code</legend>
          <OtpInput value={otp} onChange={setOtp} invalid={error?.code === 'OTP_INVALID'} disabled={submitting} focusKey={error} />
          {error && <Alert className="font-bold">{error.message}</Alert>}
          {!error && expired && <Alert className="font-bold">This code has expired. Please request a new one.</Alert>}
          {info && !error && (
            <p role="status" className="font-body text-body-md text-light-primary">
              {info}
            </p>
          )}
        </fieldset>
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            {expired ? 'Code expired' : `Code expires in ${mmss(expiresIn)}`}
          </span>
          <button
            type="button"
            onClick={resend}
            disabled={resendIn > 0 || resending}
            className={`inline-flex items-center min-h-control px-2 font-label text-label-md tabular-nums rounded-sm ${focusRing} enabled:text-light-primary enabled:underline enabled:underline-offset-4 disabled:text-light-on-surface-variant disabled:cursor-not-allowed`}
          >
            {resending ? 'Sending…' : resendIn > 0 ? `Resend in ${mmss(resendIn)}` : 'Resend code'}
          </button>
        </div>
        <button type="submit" disabled={submitting || otp.length !== 6 || mustResend} className={`${btn.primary} w-full`}>
          {submitting ? 'Verifying…' : 'Verify and continue'}
        </button>
      </form>
    </>
  );
}
