import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { safeReturnTo } from '../../lib/returnTo';
import { useAuth } from './AuthContext';

/** Where to go after login/sign-up, and an automatic redirect if the reader is already logged in. */
export function useAuthRedirect() {
  const [params] = useSearchParams();
  const returnTo = safeReturnTo(params.get('returnTo'));
  const { status } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (status === 'authenticated') navigate(returnTo, { replace: true });
  }, [status, returnTo, navigate]);

  return { returnTo, rawReturnTo: params.get('returnTo') };
}
