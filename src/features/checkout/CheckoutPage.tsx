import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { fetchCheckoutQuote } from '../../api/checkout';
import { placeOrder } from '../../api/orders';
import { Alert } from '../../components/Alert';
import { BookCover } from '../../components/BookCover';
import { SkeletonBlock } from '../../components/Skeleton';
import { Spinner } from '../../components/Spinner';
import { StepIndicator } from '../../components/StepIndicator';
import { btn, card } from '../../components/ui';
import { bookPath, parseBookId } from '../../lib/bookPath';
import { formatPrice } from '../../lib/formatPrice';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';
import { lastOrder } from './lastOrder';
import { PaymentForm } from './PaymentForms';

export function CheckoutPage() {
  useDocumentTitle('Payment');
  const cart = useCart();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // `/checkout?buy=14` = "Buy now": pay for that one book only; the cart is left untouched.
  const [params] = useSearchParams();
  const buyId = parseBookId(params.get('buy') ?? undefined);
  const items = useMemo(
    () => (buyId !== null ? [{ bookId: buyId, quantity: 1 }] : cart.items.map((i) => ({ bookId: i.bookId, quantity: i.quantity }))),
    [buyId, cart.items],
  );

  // One server-priced quote per order content. (useQuery dedupes StrictMode double mounts.)
  const intent = useQuery({
    queryKey: ['checkout-quote', user?.id, items],
    queryFn: () => fetchCheckoutQuote(items),
    enabled: (buyId !== null || cart.ready) && items.length > 0,
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  if (buyId === null && !cart.ready) return <Spinner label="Loading your cart…" />;
  if (items.length === 0) return <Navigate to="/cart" replace />;

  // The demo card was accepted: record the order on the server (it prices it again), then show it.
  async function onSuccess() {
    if (!intent.data) return;
    const { order } = await placeOrder(items);
    lastOrder.set({ amountCents: order.amountCents, lines: order.lines, reference: order.reference });
    void queryClient.invalidateQueries({ queryKey: ['orders'] });
    navigate('/checkout/success', { replace: true });
    if (buyId === null) cart.clear(); // Buy now never touches the cart
  }

  const data = intent.data;
  const err = intent.error instanceof ApiError ? intent.error : null;

  return (
    <div className="max-w-wide w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg md:pt-gutter-xl md:pb-section flex flex-col gap-gutter-lg">
      <StepIndicator current={2} />
      <div className="flex flex-col-reverse lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start gap-gutter-lg lg:gap-gutter-xl">
        <section className="w-full flex flex-col gap-gutter-md lg:sticky lg:top-[calc(theme(spacing.header)+24px)]" aria-labelledby="payment-title">
          <div className={`${card} p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md`}>
            <h1 id="payment-title" className="font-headline text-headline-lg text-light-on-surface">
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
            ) : (
              <PaymentForm amountCents={data!.amountCents} onSuccess={onSuccess} />
            )}
          </div>
          {buyId !== null ? (
            <Link to={data?.lines[0] ? bookPath({ id: buyId, title: data.lines[0].title }) : `/books/${buyId}`} className={btn.link}>
              ← Back to book
            </Link>
          ) : (
            <Link to="/cart" className={btn.link}>
              ← Back to cart
            </Link>
          )}
        </section>

        <aside className={`w-full lg:sticky lg:top-[calc(theme(spacing.header)+24px)] ${card} p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md`} aria-label="Order summary">
          <h2 className="font-headline text-headline-sm text-light-on-surface">Order summary</h2>
          {data ? (
            <>
              <ul className="flex flex-col divide-y divide-light-outline-variant border-t border-light-outline-variant">
                {data.lines.map((l) => (
                  <li key={l.bookId} className="py-gutter-sm flex items-start justify-between gap-gutter-md">
                    <div className="flex items-start gap-gutter-md min-w-0">
                      <BookCover book={{ id: l.bookId, title: l.title, author: l.author, category: l.category, coverImage: l.coverImage }} size="thumb" />
                      <div className="min-w-0">
                        <p className="font-headline text-headline-sm text-light-on-surface line-clamp-1">{l.title}</p>
                        <p className="font-body text-body-md text-light-on-surface-variant line-clamp-1">{l.author}</p>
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
                <span className="font-headline text-headline-sm text-light-on-surface">Total</span>
                <span className="font-headline text-headline-lg text-light-primary tabular-nums" data-testid="checkout-total">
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
