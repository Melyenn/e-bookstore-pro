import type { Book } from '../../api/types';
import { Icon } from '../../components/Icon';
import { focusRing } from '../../components/ui';
import { MAX_QUANTITY } from './cartReducer';

const transition = 'transition-colors duration-state-change ease-state-change';
const addCls = `w-full h-11 px-2 rounded-full font-label text-label-md whitespace-nowrap ${focusRing} ${transition} bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-primary hover:text-light-on-primary hover:border-light-primary`;
const stepCls = `buy-step inline-flex items-center justify-center shrink-0 w-8 h-8 rounded-full text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 disabled:hover:bg-transparent disabled:cursor-not-allowed ${focusRing} ${transition}`;

/**
 * "Add to cart" until the book is in the cart, then a − n + stepper filling the same 44 px slot.
 * At 1 copy, − takes the book out of the cart and the button shows "Add to cart" again.
 * Inside a narrow `.buy-actions` container the label shortens to "Add" (see index.css).
 */
export function CartQuantityControl({
  book,
  quantity,
  onAdd,
  onQuantity,
  onRemove,
}: {
  book: Book;
  quantity: number;
  onAdd: (book: Book) => void;
  onQuantity: (bookId: number, quantity: number) => void;
  onRemove: (bookId: number) => void;
}) {
  if (quantity <= 0) {
    return (
      <button type="button" onClick={() => onAdd(book)} className={addCls} aria-label={`Add ${book.title} to cart`}>
        <span className="buy-label-long">Add to cart</span>
        <span className="buy-label-short">Add</span>
      </button>
    );
  }
  const last = quantity <= 1;
  return (
    <div
      role="group"
      aria-label={`Quantity of ${book.title} in your cart`}
      className="w-full h-11 flex items-center justify-between gap-0.5 px-1 rounded-full bg-light-primary text-light-on-primary border border-light-primary"
    >
      <button
        type="button"
        onClick={() => (last ? onRemove(book.id) : onQuantity(book.id, quantity - 1))}
        aria-label={last ? `Remove ${book.title} from cart` : `Decrease quantity of ${book.title}`}
        className={stepCls}
      >
        <Icon name="remove" className="text-[1.125rem]" />
      </button>
      <span className="min-w-5 text-center font-label text-label-md tabular-nums" aria-live="polite">
        {quantity}
      </span>
      <button
        type="button"
        onClick={() => onQuantity(book.id, quantity + 1)}
        disabled={quantity >= MAX_QUANTITY}
        aria-label={`Increase quantity of ${book.title}`}
        className={stepCls}
      >
        <Icon name="add" className="text-[1.125rem]" />
      </button>
    </div>
  );
}
