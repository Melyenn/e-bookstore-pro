import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Spinner } from '../../components/Spinner';
import { withReturnTo } from '../../lib/returnTo';
import { useAuth } from './AuthContext';

/** Route guard: waits for session restore, then sends guests to /login?returnTo=<this page>. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Spinner label="Checking your session…" />;
  if (status === 'guest') return <Navigate to={withReturnTo('/login', location.pathname + location.search)} replace />;
  return <>{children}</>;
}
