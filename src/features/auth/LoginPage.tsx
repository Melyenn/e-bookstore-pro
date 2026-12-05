import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import * as authApi from '../../api/auth';
import { ApiError } from '../../api/client';
import { Alert } from '../../components/Alert';
import { PasswordField } from '../../components/PasswordField';
import { btn, input } from '../../components/ui';
import { withReturnTo } from '../../lib/returnTo';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { useAuth } from './AuthContext';
import { AuthLayout } from './AuthLayout';
import { useAuthRedirect } from './useAuthRedirect';

export function LoginPage() {
  useDocumentTitle('Log in');
  const { signIn } = useAuth();
  const { returnTo } = useAuthRedirect();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { user } = await authApi.login(email, password);
      signIn(user); // useAuthRedirect then navigates to returnTo; CartContext applies any pending add
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout tagline="Welcome back. Your shelf is right where you left it." bannerVerb="Log in">
      <div className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md text-light-primary">Welcome back</span>
        <h1 className="font-headline text-headline-md text-light-on-surface">Log in to your account</h1>
      </div>
      <form className="flex flex-col gap-gutter-md" onSubmit={onSubmit} noValidate>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-email" className="font-label text-label-md text-light-on-surface">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={input}
          />
        </div>
        <PasswordField id="login-password" value={password} onChange={setPassword} autoComplete="current-password" />
        {error && <Alert>{error}</Alert>}
        <button type="submit" disabled={submitting || !email || !password} className={`${btn.primary} w-full mt-gutter-xs`}>
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <div className="pt-gutter-sm border-t border-light-outline-variant text-center">
        <p className="font-body text-body-md text-light-on-surface-variant">
          New here?{' '}
          <Link to={withReturnTo('/signup', returnTo)} className={`${btn.link} min-h-0`}>
            Create an account
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
