import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate, useBlocker, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { fetchCheckoutQuote } from '../../api/checkout';
import { placeOrder } from '../../api/orders';
import type { ShippingAddress, ShippingMethod } from '../../api/types';
import { Alert } from '../../components/Alert';
import { BookCover } from '../../components/BookCover';
import { Icon } from '../../components/Icon';
import { SkeletonBlock } from '../../components/Skeleton';
import { Spinner } from '../../components/Spinner';
import { StepIndicator } from '../../components/StepIndicator';
import { btn, card, focusRing } from '../../components/ui';
import { bookPath, parseBookId } from '../../lib/bookPath';
import { formatPrice } from '../../lib/formatPrice';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';
import { lastOrder } from './lastOrder';
import { LeaveWarning } from './LeaveWarning';
import { OrderTotals } from './OrderTotals';
import { PaymentForm } from './PaymentForms';
import { ShippingForm } from './ShippingForm';
import {
  emptyAddress,
  formatAddress,
  formatEta,
  isDirtyAddress,
  savedDelivery,
  trimAddress,
  validateAddress,
  type AddressErrors,
  type AddressField,
} from './shippingAddress';

export function CheckoutPage() {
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

  // A reader who has ordered before starts on payment with their last address; everyone else fills it in.
  const saved = useMemo(() => savedDelivery.get(user?.id), [user?.id]);
  const [address, setAddress] = useState<ShippingAddress>(() => saved.address ?? emptyAddress());
  const [method, setMethod] = useState<ShippingMethod>(saved.method ?? 'standard');
  const [remember, setRemember] = useState(saved.remember);
  const [stage, setStage] = useState<'delivery' | 'payment'>(saved.address ? 'payment' : 'delivery');
  const [errors, setErrors] = useState<AddressErrors>({});
  const [deliveryError, setDeliveryError] = useState<string | null>(null);
  useDocumentTitle(stage === 'delivery' ? 'Delivery' : 'Payment');

  // One server-priced quote per order content and delivery choice; the old one stays visible while
  // a changed delivery method is re-priced.
  const intent = useQuery({
    queryKey: ['checkout-quote', user?.id, items, method],
    queryFn: () => fetchCheckoutQuote(items, method),
    enabled: (buyId !== null || cart.ready) && items.length > 0,
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
  });

  // Delivery details only reach us with the order, so until it is placed, leaving loses them.
  const orderPlaced = useRef(false);
  const detailsAtRisk = isDirtyAddress(address, saved.address ?? null);
  const blocker = useBlocker(
    useCallback(
      ({ currentLocation, nextLocation }: { currentLocation: { pathname: string }; nextLocation: { pathname: string } }) =>
        !orderPlaced.current && detailsAtRisk && currentLocation.pathname !== nextLocation.pathname,
      [detailsAtRisk],
    ),
  );
  // Closing the tab or reloading is the browser's own warning, not ours.
  useEffect(() => {
    if (!detailsAtRisk) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [detailsAtRisk]);

  if (buyId === null && !cart.ready) return <Spinner label="Loading your cart…" />;
  if (items.length === 0) return <Navigate to="/cart" replace />;

  /** While a message is showing, keep checking that field as the reader types. */
  function onAddressChange(next: ShippingAddress) {
    setAddress(next);
    setErrors((prev) => {
      const shown = Object.keys(prev) as AddressField[];
      if (shown.length === 0) return prev;
      const fresh = validateAddress(next);
      const kept: AddressErrors = {};
      for (const field of shown) if (fresh[field]) kept[field] = fresh[field];
      return kept;
    });
  }

  function onContinue() {
    const next = validateAddress(address);
    setErrors(next);
    setDeliveryError(null);
    if (Object.keys(next).length > 0) {
      const first = Object.keys(next)[0] as AddressField;
      document.getElementById(`ship-${first === 'fullName' ? 'name' : first}`)?.focus();
      return;
    }
    setAddress(trimAddress(address));
    setStage('payment');
  }

  // The demo card was accepted: record the order on the server (it prices it again), then show it.
  async function onSuccess() {
    if (!intent.data) return;
    const shipTo = trimAddress(address);
    try {
      const { order } = await placeOrder(items, { shippingMethod: method, address: shipTo });
      // The details are safe now: the order carries them, and the success page is not a loss.
      orderPlaced.current = true;
      // Only what the reader asked us to keep; unticking also wipes anything kept earlier.
      if (remember) savedDelivery.save(user?.id, { address: shipTo, method });
      else savedDelivery.forget(user?.id);
      lastOrder.set(order);
    } catch (err) {
      // The server is the authority on the address: show its complaints on the form, not on the card.
      if (err instanceof ApiError && err.code === 'VALIDATION_ERROR') {
        const issues = (err.details.issues as { path: string; message: string }[] | undefined) ?? [];
        const mapped: AddressErrors = {};
        for (const issue of issues) {
          const field = issue.path.replace(/^address\./, '') as AddressField;
          if (field in shipTo) mapped[field] = issue.message;
        }
        setErrors(mapped);
        setDeliveryError(Object.keys(mapped).length ? 'Please check your delivery address.' : err.message);
        setStage('delivery');
        return;
      }
      throw err;
    }
    void queryClient.invalidateQueries({ queryKey: ['orders'] });
    navigate('/checkout/success', { replace: true });
    if (buyId === null) cart.clear(); // Buy now never touches the cart
  }

  const data = intent.data;
  const err = intent.error instanceof ApiError ? intent.error : null;
  const bookCount = (data?.lines ?? []).reduce((n, l) => n + l.quantity, 0);

  return (
    <div className="max-w-wide w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg md:pt-gutter-xl md:pb-section flex flex-col gap-gutter-lg">
      <LeaveWarning
        open={blocker.state === 'blocked'}
        onStay={() => blocker.reset?.()}
        onLeave={() => blocker.proceed?.()}
      />
      <StepIndicator current={stage === 'delivery' ? 2 : 3} />
      <div className="flex flex-col-reverse lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start gap-gutter-lg lg:gap-gutter-xl">
        <section className="w-full flex flex-col gap-gutter-md" aria-labelledby="checkout-title">
          <div className={`${card} p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md`}>
            <h1 id="checkout-title" className="font-headline text-headline-lg text-light-on-surface">
              {stage === 'delivery' ? 'Delivery' : 'Payment'}
            </h1>
            {intent.isPending ? (
              <div className="flex flex-col gap-gutter-md" aria-busy="true" aria-label="Preparing checkout">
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
            ) : stage === 'delivery' ? (
              <>
                {deliveryError && <Alert>{deliveryError}</Alert>}
                <ShippingForm
                  address={address}
                  onChange={onAddressChange}
                  errors={errors}
                  options={data?.shippingOptions}
                  method={method}
                  onMethodChange={setMethod}
                  remember={remember}
                  onRememberChange={setRemember}
                  itemsCents={data?.itemsCents}
                  onSubmit={onContinue}
                />
              </>
            ) : (
              <>
                <div className="rounded-xl border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-sm" aria-label="Delivery details">
                  <div className="flex items-start justify-between gap-gutter-md">
                    <p className="flex items-start gap-2 font-body text-body-md text-light-on-surface">
                      <Icon name="location_on" className="text-light-primary shrink-0 mt-0.5" />
                      <span>
                        <span className="block font-label text-label-md text-light-on-surface-variant">Deliver to</span>
                        {formatAddress(address)}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setDeliveryError(null);
                        setStage('delivery');
                      }}
                      className={`${btn.link} shrink-0`}
                    >
                      <Icon name="edit" className="text-[1.125rem]" />
                      Change
                    </button>
                  </div>
                  {data && (
                    <p className="flex items-start gap-2 font-body text-body-md text-light-on-surface">
                      <Icon name="local_shipping" className="text-light-primary shrink-0 mt-0.5" />
                      <span>
                        {data.shipping.label} · arrives {formatEta(data.shipping.etaDays)} ·{' '}
                        <span className="tabular-nums">{data.shipping.cents === 0 ? 'Free' : formatPrice(data.shipping.cents)}</span>
                      </span>
                    </p>
                  )}
                </div>
                <PaymentForm amountCents={data!.amountCents} onSuccess={onSuccess} />
              </>
            )}
          </div>
          {buyId !== null ? (
            <Link to={data?.lines[0] ? bookPath({ id: buyId, title: data.lines[0].title }) : `/books/${buyId}`} className={`${btn.link} ${focusRing}`}>
              ← Back to book
            </Link>
          ) : (
            <Link to="/cart" className={`${btn.link} ${focusRing}`}>
              ← Back to cart
            </Link>
          )}
        </section>

        <aside className={`w-full lg:sticky lg:top-[calc(theme(spacing.header)+1.5rem)] ${card} p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md`} aria-label="Order summary">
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
              <OrderTotals
                itemsCents={data.itemsCents}
                shippingCents={data.shipping.cents}
                shippingLabel={data.shipping.label}
                amountCents={data.amountCents}
                currency={data.currency}
                bookCount={bookCount}
                totalTestId="checkout-total"
              />
              <p className="font-body text-body-md text-light-on-surface-variant">Prices and delivery confirmed by our server. Delivery within Germany.</p>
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
