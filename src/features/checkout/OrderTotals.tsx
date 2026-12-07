import type { OrderAmounts } from '../../api/types';
import { formatPrice } from '../../lib/formatPrice';

interface Props extends OrderAmounts {
  shippingCents: number;
  /** "Standard delivery" / "Express delivery". */
  shippingLabel: string;
  /** Books in the order, for "Subtotal (3 books)". */
  bookCount: number;
  totalTestId?: string;
}

function Row({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-gutter-sm">
      <span className={`font-body text-body-md ${muted ? 'text-light-on-surface-variant' : 'text-light-on-surface'}`}>{label}</span>
      <span className="font-label text-label-lg text-light-on-surface tabular-nums">{value}</span>
    </div>
  );
}

/**
 * The money part of every order summary (checkout, success screen, order history): the books, the
 * delivery charge and what the reader pays. Catalog prices are final, so nothing is added on top.
 */
export function OrderTotals({ itemsCents, shippingCents, shippingLabel, amountCents, bookCount, totalTestId }: Props) {
  return (
    <div className="flex flex-col gap-gutter-xs">
      <Row label={`Subtotal (${bookCount} ${bookCount === 1 ? 'book' : 'books'})`} value={formatPrice(itemsCents)} />
      <Row
        label={shippingLabel}
        value={shippingCents === 0 ? 'Free' : formatPrice(shippingCents)}
      />
      <div className="pt-gutter-sm mt-gutter-xs border-t border-light-outline-variant flex items-baseline justify-between gap-gutter-sm">
        <span className="font-headline text-headline-sm text-light-on-surface">Total</span>
        <span className="font-headline text-headline-lg text-light-primary tabular-nums" data-testid={totalTestId}>
          {formatPrice(amountCents)}
        </span>
      </div>
    </div>
  );
}
