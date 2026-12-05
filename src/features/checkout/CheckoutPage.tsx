import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Elements } from '@stripe/react-stripe-js';
import { loadStripe, type Appearance } from '@stripe/stripe-js';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { createPaymentIntent } from '../../api/checkout';
import { Alert } from '../../components/Alert';
import { BookCover } from '../../components/BookCover';
import { SkeletonBlock } from '../../components/Skeleton';
import { Spinner } from '../../components/Spinner';
import { StepIndicator } from '../../components/StepIndicator';
import { btn, card } from '../../components/ui';
import { formatPrice } from '../../lib/formatPrice';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';
import { lastOrder } from './lastOrder';
import { MockPaymentForm, StripePaymentForm } from './PaymentForms';

const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string | undefined;
const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

/** Payment Element themed with the design tokens. */
const appearance: Appearance = {
  theme: 'stripe',
  variables: {
    colorPrimary: '#0B3324',
    colorBackground: '#F7F3EB',
    colorText: '#1E1B18',
    colorTextSecondary: '#4A443D',
    colorDanger: '#BA1A1A',
    fontFamily: 'Lato, system-ui, sans-serif',
    fontSizeBase: '16px',
    borderRadius: '8px',
    focusBoxShadow: '0 0 0 2px #F7F3EB, 0 0 0 4px #0B3324',
  },
  rules: {
    '.Input': { border: '1px solid #635B52', boxShadow: 'none' },
    '.Label': { fontWeight: '700', fontSize: '14px', color: '#4A443D' },
  },
};

export function CheckoutPage() {
  useDocumentTitle('Payment');
  const cart = useCart();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const items = useMemo(() => cart.items.map((i) => ({ bookId: i.bookId, quantity: i.quantity })), [cart.items]);

  // One PaymentIntent per cart content; the server prices it. (useQuery dedupes StrictMode double mounts.)
  const intent = useQuery({
    queryKey: ['payment-intent', user?.id, items],
    queryFn: () => createPaymentIntent(items),
    enabled: cart.ready && items.length > 0,
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  if (!cart.ready) return <Spinner label="Loading your cart…" />;
  if (items.length === 0) return <Navigate to="/cart" replace />;

  function onSuccess(paymentIntentId?: string) {
    if (!intent.data) return;
    lastOrder.set({ amountCents: intent.data.amountCents, lines: intent.data.lines, paymentIntentId });
    navigate('/checkout/success', { replace: true });
    cart.clear();
  }

  const data = intent.data;
  const err = intent.error instanceof ApiError ? intent.error : null;
  const misconfigured = data?.mode === 'stripe' && !stripePromise;

  return (
    <div className="max-w-page w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg md:pt-section md:pb-section flex flex-col gap-gutter-lg md:gap-gutter-xl">
      <StepIndicator current={2} />
      <div className="flex flex-col-reverse lg:flex-row items-start justify-between gap-gutter-xl lg:gap-section">
        <section className="w-full lg:max-w-col-main flex flex-col gap-gutter-lg" aria-labelledby="payment-title">
          <div className={`${card} p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg`}>
            <h1 id="payment-title" className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface">
              Payment
            </h1>
            {intent.isPending ? (
              <div className="flex flex-col gap-gutter-md" aria-busy="true" aria-label="Preparing payment">
                <SkeletonBlock className="h-[120px] rounded-xl" />
                <SkeletonBlock className="h-12 rounded-full" />
              </div>
            ) : intent.isError ? (
              <div className="flex flex-col gap-gutter-md">
                <Alert>
                  {err?.code === 'BOOK_NOT_FOUND'
                    ? 'Some books in your cart are no longer available. Please review your cart.'
                    : err?.code === 'UNAUTHENTICATED'
                      ? 'Your session has expired. Please log in again.'
                      : (intent.error?.message ?? 'We could not prepare the payment.')}
                </Alert>
                {err?.code === 'UNAUTHENTICATED' ? (
                  <button type="button" className={btn.primary} onClick={() => signOut().then(() => navigate('/login?returnTo=%2Fcheckout'))}>
                    Log in again
                  </button>
                ) : err?.code === 'BOOK_NOT_FOUND' ? (
                  <Link to="/cart" className={btn.primary}>
                    Review cart
                  </Link>
                ) : (
                  <button type="button" className={btn.primary} onClick={() => intent.refetch()}>
                    Try again
                  </button>
                )}
              </div>
            ) : misconfigured ? (
              <Alert>Payments are not configured: VITE_STRIPE_PUBLISHABLE_KEY is missing.</Alert>
            ) : data!.mode === 'stripe' ? (
              <Elements stripe={stripePromise} options={{ clientSecret: data!.clientSecret, appearance, fonts: [{ cssSrc: 'https://fonts.googleapis.com/css2?family=Lato:wght@400;700&display=swap' }] }}>
                <StripePaymentForm amountCents={data!.amountCents} onSuccess={onSuccess} />
              </Elements>
            ) : (
              <MockPaymentForm amountCents={data!.amountCents} onSuccess={onSuccess} />
            )}
          </div>
          <Link to="/cart" className={btn.link}>
            ← Back to cart
          </Link>
        </section>

        <aside className={`w-full lg:max-w-col-side lg:sticky lg:top-24 ${card} p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg`} aria-label="Order summary">
          <h2 className="font-headline text-headline-md text-light-on-surface">Order summary</h2>
          {data ? (
            <>
              <ul className="flex flex-col divide-y divide-light-outline-variant border-t border-light-outline-variant">
                {data.lines.map((l) => (
                  <li key={l.bookId} className="py-gutter-md flex items-center justify-between gap-gutter-md">
                    <div className="flex items-center gap-gutter-md min-w-0">
                      <BookCover book={{ id: l.bookId, title: l.title, author: l.author, category: l.category }} size="thumb" />
                      <div className="min-w-0">
                        <p className="font-headline text-headline-sm text-light-on-surface">{l.title}</p>
                        <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                          {l.quantity} × {formatPrice(l.unitPriceCents)}
                        </p>
                      </div>
                    </div>
                    <span className="font-label text-label-lg text-light-on-surface tabular-nums shrink-0">{formatPrice(l.unitPriceCents * l.quantity)}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-gutter-md border-t border-light-outline-variant flex items-baseline justify-between gap-gutter-sm">
                <span className="font-headline text-headline-md text-light-on-surface">Total</span>
                <span className="font-headline text-total-lg text-light-primary tabular-nums" data-testid="checkout-total">
                  {formatPrice(data.amountCents)}
                </span>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">Prices confirmed by our server. No shipping — digital editions.</p>
            </>
          ) : (
            <div className="flex flex-col gap-gutter-md" aria-hidden="true">
              <SkeletonBlock className="h-20" />
              <SkeletonBlock className="h-20" />
              <SkeletonBlock className="h-10" />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
