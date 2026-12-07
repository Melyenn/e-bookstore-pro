import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchOrders } from '../../api/orders';
import type { Order } from '../../api/types';
import { BookCover } from '../../components/BookCover';
import { Icon } from '../../components/Icon';
import { SkeletonBlock } from '../../components/Skeleton';
import { btn, card, focusRing } from '../../components/ui';
import { bookPath } from '../../lib/bookPath';
import { formatPrice } from '../../lib/formatPrice';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { useAuth } from '../auth/AuthContext';
import { CatalogError } from '../catalog/CatalogStates';
import { METHOD_LABELS, formatAddress } from '../checkout/shippingAddress';

/** "December 5, 2026 at 4:20 PM" in the reader's time zone. */
const orderDate = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function OrderCard({ order }: { order: Order }) {
  const count = order.lines.reduce((n, l) => n + l.quantity, 0);
  const headingId = `order-${order.reference}`;
  return (
    <article aria-labelledby={headingId} className={`${card} flex flex-col`}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-gutter-md gap-y-1 px-gutter-md md:px-gutter-lg py-gutter-sm border-b border-light-divider">
        <div className="flex flex-col">
          <h2 id={headingId} className="font-headline text-headline-sm text-light-on-surface">
            Order <span className="font-mono">{order.reference}</span>
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Placed <time dateTime={order.createdAt}>{orderDate(order.createdAt)}</time>{' '}
            <span className="whitespace-nowrap">
              · {count} {count === 1 ? 'book' : 'books'}
            </span>
          </p>
        </div>
        <p className="font-headline text-headline-md text-light-primary tabular-nums" aria-label={`Total ${formatPrice(order.amountCents)}`}>
          {formatPrice(order.amountCents)}
        </p>
      </header>
      <ul aria-label={`Books in order ${order.reference}`} className="flex flex-col divide-y divide-light-divider px-gutter-md md:px-gutter-lg">
        {order.lines.map((l) => (
          <li key={l.bookId} className="py-gutter-sm flex items-center gap-gutter-md">
            <BookCover book={{ id: l.bookId, title: l.title, author: l.author, category: l.category, coverImage: l.coverImage }} size="thumb" decorative />
            <div className="min-w-0 flex-1">
              <p className="font-headline text-headline-sm text-light-on-surface truncate" title={l.title}>
                <Link to={bookPath({ id: l.bookId, title: l.title })} className={`rounded-sm hover:text-light-primary hover:underline underline-offset-4 ${focusRing}`}>
                  {l.title}
                </Link>
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant truncate">{l.author}</p>
            </div>
            <div className="shrink-0 text-right tabular-nums">
              <p className="font-label text-label-lg text-light-on-surface">{formatPrice(l.unitPriceCents * l.quantity)}</p>
              {l.quantity > 1 && (
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {l.quantity} × {formatPrice(l.unitPriceCents)}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {/* Orders placed before the shop delivered anywhere carry no address: then there is nothing to show. */}
      {order.shippingAddress && (
        <footer className="px-gutter-md md:px-gutter-lg py-gutter-sm border-t border-light-divider grid gap-gutter-sm sm:grid-cols-2">
          <p className="flex items-start gap-2 font-body text-body-md text-light-on-surface-variant">
            <Icon name="local_shipping" className="text-light-primary shrink-0 mt-0.5" />
            <span>
              <span className="block font-label text-label-md text-light-on-surface-variant">
                {order.shippingMethod ? METHOD_LABELS[order.shippingMethod] : 'Delivery'} ·{' '}
                {order.shippingCents === 0 ? 'Free' : formatPrice(order.shippingCents)}
              </span>
              <span className="text-light-on-surface">{formatAddress(order.shippingAddress)}</span>
            </span>
          </p>
          <dl className="font-body text-body-md text-light-on-surface-variant tabular-nums sm:text-right">
            <div className="flex sm:justify-end gap-2">
              <dt>Books</dt>
              <dd className="text-light-on-surface">{formatPrice(order.itemsCents)}</dd>
            </div>
            <div className="flex sm:justify-end gap-2">
              <dt>Delivery</dt>
              <dd className="text-light-on-surface">{order.shippingCents === 0 ? 'Free' : formatPrice(order.shippingCents)}</dd>
            </div>
          </dl>
        </footer>
      )}
    </article>
  );
}

/** /orders — the logged-in reader's placed orders, newest first (view only). */
export function OrdersPage() {
  useDocumentTitle('Your orders');
  const { user } = useAuth();
  const orders = useQuery({ queryKey: ['orders', user?.id], queryFn: fetchOrders, enabled: Boolean(user) });
  const items = orders.data?.items;

  return (
    <div className="max-w-page w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg md:py-section flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-xs pb-gutter-md border-b border-light-divider">
        <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface">Your orders</h1>
        <p className="font-body text-body-md text-light-on-surface-variant" aria-live="polite">
          {items ? (items.length === 0 ? 'No orders yet' : `${items.length} ${items.length === 1 ? 'order' : 'orders'}, newest first`) : 'Loading orders…'}
        </p>
      </div>

      {orders.isPending ? (
        <div className="flex flex-col gap-gutter-md" aria-busy="true" aria-label="Loading orders">
          <SkeletonBlock className="h-40 rounded-xl" />
          <SkeletonBlock className="h-40 rounded-xl" />
        </div>
      ) : orders.isError ? (
        <CatalogError message={orders.error.message} onRetry={() => orders.refetch()} retrying={orders.isFetching} />
      ) : items!.length === 0 ? (
        <div className={`${card} p-gutter-lg flex flex-col items-center text-center gap-gutter-md`}>
          <p className="font-headline text-headline-md text-light-on-surface">You haven't ordered any books yet.</p>
          <p className="font-body text-body-md text-light-on-surface-variant">Books you pay for will show up here.</p>
          <Link to="/books" className={btn.primary}>
            Browse books
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-md">
          {items!.map((o) => (
            <OrderCard key={o.reference} order={o} />
          ))}
        </div>
      )}
    </div>
  );
}
