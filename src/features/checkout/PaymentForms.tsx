import { useState, type FormEvent } from 'react';
import { PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { Alert } from '../../components/Alert';
import { Icon } from '../../components/Icon';
import { btn } from '../../components/ui';
import { formatPrice } from '../../lib/formatPrice';
import { formatCardNumber, formatExpiry, mockCharge } from './mockCard';

interface Props {
  amountCents: number;
  onSuccess: (paymentIntentId?: string) => void;
}

function PayButton({ amountCents, busy, disabled }: { amountCents: number; busy: boolean; disabled?: boolean }) {
  return (
    <div className="flex flex-col gap-gutter-sm">
      <button type="submit" disabled={busy || disabled} className={`${btn.primary} w-full tabular-nums`}>
        {busy ? (
          <>
            <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" />
            Processing…
          </>
        ) : (
          `Pay ${formatPrice(amountCents)}`
        )}
      </button>
      <div className="flex items-start gap-2 text-light-on-surface-variant pt-1">
        <Icon name="lock" className="text-light-primary shrink-0 mt-0.5" />
        <p className="font-body text-body-md">Payments are processed securely by Stripe. Test mode – no real money is charged.</p>
      </div>
    </div>
  );
}

/** Real Stripe Payment Element (card only). Card data goes straight from the browser to Stripe. */
export function StripePaymentForm({ amountCents, onSuccess }: Props) {
  const stripe = useStripe();
  const elements = useElements();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setError(null);
    setBusy(true);
    const { error: err, paymentIntent } = await stripe.confirmPayment({ elements, redirect: 'if_required' });
    if (err) {
      setError(err.message ?? 'The payment could not be completed. Please try again.');
      setBusy(false);
      return;
    }
    if (paymentIntent?.status === 'succeeded') {
      onSuccess(paymentIntent.id);
    } else {
      setError('The payment is still processing. Please wait a moment and check again.');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-gutter-lg" noValidate>
      <div className="min-h-[120px]">
        {!ready && <div className="h-[120px] rounded-xl bg-light-surface-container-low animate-pulse" aria-hidden="true" />}
        <PaymentElement onReady={() => setReady(true)} options={{ layout: 'tabs', wallets: { applePay: 'never', googlePay: 'never' } }} />
      </div>
      {error && <Alert className="font-bold">{error}</Alert>}
      <PayButton amountCents={amountCents} busy={busy} disabled={!stripe || !ready} />
    </form>
  );
}

const field = 'w-full min-h-control border-0 bg-transparent p-0 font-mono text-body-md text-light-on-surface tabular-nums placeholder:text-light-outline focus:ring-0 focus-visible:outline-none';

/** Local-only simulator styled like the design's card group (see mockCard.ts). */
export function MockPaymentForm({ amountCents, onSuccess }: Props) {
  const [number, setNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    await new Promise((r) => setTimeout(r, 900)); // feel like a network round-trip
    const result = mockCharge(number, expiry, cvc);
    if (result.ok) onSuccess();
    else {
      setError(result.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-gutter-lg" noValidate>
      <p className="rounded-md bg-light-secondary-container px-gutter-md py-gutter-sm font-body text-body-md text-light-on-secondary-container">
        Local mock payments (no Stripe keys configured). Use <span className="font-mono">4242 4242 4242 4242</span> to succeed or{' '}
        <span className="font-mono">4000 0000 0000 0002</span> to be declined.
      </p>
      <fieldset className="flex flex-col gap-gutter-xs">
        <legend className="sr-only">Card details</legend>
        <div className="rounded-xl bg-light-surface border border-light-outline overflow-hidden focus-within:ring-2 focus-within:ring-light-primary focus-within:ring-offset-2">
          <div className="border-b border-light-outline-variant px-gutter-md py-gutter-sm flex flex-col gap-1">
            <label htmlFor="card-number" className="font-label text-label-md text-light-on-surface-variant">
              Card number
            </label>
            <div className="relative flex items-center">
              <input id="card-number" inputMode="numeric" autoComplete="cc-number" placeholder="1234 1234 1234 1234" value={number} onChange={(e) => setNumber(formatCardNumber(e.target.value))} className={`${field} pr-10`} />
              <Icon name="credit_card" className="text-light-on-surface-variant absolute right-0 pointer-events-none" />
            </div>
          </div>
          <div className="grid grid-cols-2 divide-x divide-light-outline-variant">
            <div className="px-gutter-md py-gutter-sm flex flex-col gap-1">
              <label htmlFor="card-expiry" className="font-label text-label-md text-light-on-surface-variant">
                Expiry date
              </label>
              <input id="card-expiry" inputMode="numeric" autoComplete="cc-exp" placeholder="MM / YY" value={expiry} onChange={(e) => setExpiry(formatExpiry(e.target.value))} className={field} />
            </div>
            <div className="px-gutter-md py-gutter-sm flex flex-col gap-1">
              <label htmlFor="card-cvc" className="font-label text-label-md text-light-on-surface-variant">
                CVC
              </label>
              <input id="card-cvc" inputMode="numeric" autoComplete="cc-csc" placeholder="123" value={cvc} onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))} className={field} />
            </div>
          </div>
        </div>
      </fieldset>
      {error && <Alert className="font-bold">{error}</Alert>}
      <PayButton amountCents={amountCents} busy={busy} />
    </form>
  );
}
