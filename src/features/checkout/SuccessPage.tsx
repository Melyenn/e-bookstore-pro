import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookCover } from '../../components/BookCover';
import { CoverFan } from '../../components/CoverFan';
import { Icon } from '../../components/Icon';
import { StepIndicator } from '../../components/StepIndicator';
import { btn, card } from '../../components/ui';
import { formatPrice } from '../../lib/formatPrice';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { lastOrder } from './lastOrder';

export function SuccessPage() {
  useDocumentTitle('Payment successful');
  const [order] = useState(lastOrder.get);

  return (
    <div className="max-w-page w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg md:pt-section md:pb-section flex-1 flex flex-col items-center justify-center gap-gutter-xl">
      <StepIndicator current={3} />
      <section className="max-w-xl w-full flex flex-col items-center text-center gap-gutter-lg" aria-labelledby="success-heading">
        <CoverFan
          books={[
            { title: 'Siddhartha', author: 'Hermann Hesse', category: 'Classics', tone: 'arch' },
            { title: 'The Hobbit', author: 'J.R.R. Tolkien', category: 'Fantasy', tone: 'fiction' },
            { title: 'Neverending Story', author: 'Michael Ende', category: 'Fantasy', tone: 'poetry' },
          ]}
        >
          <div className="absolute -bottom-1 z-20 w-12 h-12 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shadow-md border-2 border-light-surface">
            <Icon name="check" />
          </div>
        </CoverFan>
        <div className="flex flex-col gap-gutter-xs" role="status">
          <h1 id="success-heading" className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
            Thank you, your payment was successful
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant tabular-nums text-pretty">
            {order ? `We received ${formatPrice(order.amountCents)}. Happy reading!` : 'Happy reading!'}
          </p>
        </div>
        {order && order.lines.length > 0 && (
          <div className={`w-full ${card} px-gutter-lg py-gutter-sm text-left`}>
            <ul aria-label="Books in your order" className="divide-y divide-light-outline-variant">
              {order.lines.map((l) => (
                <li key={l.bookId} className="py-gutter-md flex items-center gap-gutter-md">
                  <BookCover book={{ id: l.bookId, title: l.title, author: l.author, category: l.category }} size="thumb" />
                  <span className="font-headline text-headline-sm md:text-headline-md text-light-on-surface flex-1">{l.title}</span>
                  {l.quantity > 1 && <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">× {l.quantity}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        {order?.paymentIntentId && <p className="font-mono text-mono-md text-light-on-surface-variant">Payment reference: {order.paymentIntentId}</p>}
        <div className="flex flex-col items-center gap-gutter-sm">
          <Link to="/books" className={`${btn.primary} px-8`}>
            Continue browsing
          </Link>
          <Link to="/" className={`${btn.link} px-4`}>
            Back to home
          </Link>
        </div>
      </section>
    </div>
  );
}
