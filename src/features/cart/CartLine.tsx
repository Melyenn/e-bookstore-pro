import { memo } from 'react';
import { Link } from 'react-router-dom';
import { BookCover } from '../../components/BookCover';
import { Icon } from '../../components/Icon';
import { focusRing } from '../../components/ui';
import { bookPath } from '../../lib/bookPath';
import { formatPrice } from '../../lib/formatPrice';
import { MAX_QUANTITY, type CartItem } from './cartReducer';

const step = `inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface hover:bg-light-surface-container disabled:text-light-outline disabled:hover:bg-transparent disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary`;

export const CartLine = memo(function CartLine({
  item,
  onQuantity,
  onRemove,
}: {
  item: CartItem;
  onQuantity: (bookId: number, q: number) => void;
  onRemove: (bookId: number) => void;
}) {
  return (
    <article className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant shadow-sm p-gutter-md flex items-start justify-between gap-gutter-md">
      <div className="flex items-start gap-gutter-md min-w-0">
        <BookCover book={{ id: item.bookId, title: item.title, author: item.author, category: item.category, coverImage: item.coverImage }} size="line" />
        <div className="flex flex-col gap-gutter-xs min-w-0">
          <div className="min-w-0">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              <Link to={bookPath({ id: item.bookId, title: item.title })} className={`rounded-sm hover:text-light-primary hover:underline underline-offset-4 ${focusRing}`}>
                {item.title}
              </Link>
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">{item.author}</p>
            <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">{formatPrice(item.priceCents)} each</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-gutter-md gap-y-gutter-xs">
            <div role="group" aria-label={`Quantity for ${item.title}`} className="inline-flex items-center gap-0.5 p-0.5 rounded-full bg-light-surface-container-low border border-light-outline-variant">
              <button
                type="button"
                aria-label={item.quantity <= 1 ? `Remove ${item.title} from cart` : `Decrease quantity of ${item.title}`}
                onClick={() => (item.quantity <= 1 ? onRemove(item.bookId) : onQuantity(item.bookId, item.quantity - 1))}
                className={step}
              >
                <Icon name="remove" className="text-[1.125rem]" />
              </button>
              <span className="min-w-6 text-center font-label text-label-md text-light-on-surface tabular-nums" aria-live="polite" aria-label={`Quantity ${item.quantity}`}>
                {item.quantity}
              </span>
              <button
                type="button"
                aria-label={`Increase quantity of ${item.title}`}
                disabled={item.quantity >= MAX_QUANTITY}
                onClick={() => onQuantity(item.bookId, item.quantity + 1)}
                className={step}
              >
                <Icon name="add" className="text-[1.125rem]" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => onRemove(item.bookId)}
              aria-label={`Remove ${item.title} from cart`}
              className={`inline-flex items-center min-h-11 px-2 font-label text-label-md text-light-on-surface-variant underline underline-offset-4 hover:text-light-on-surface rounded-sm ${focusRing}`}
            >
              Remove
            </button>
          </div>
        </div>
      </div>
      <div className="text-right shrink-0">
        <span className="font-label text-label-lg text-light-on-surface tabular-nums">{formatPrice(item.priceCents * item.quantity)}</span>
      </div>
    </article>
  );
});
