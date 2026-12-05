import type { Book } from '../../api/types';
import { focusRing } from '../../components/ui';
import { useCart } from './CartContext';
import { CartQuantityControl } from './CartQuantityControl';
import { useAddToCart, useBuyNow } from './useAddToCart';

/**
 * The two purchase buttons used everywhere a book can be bought, side by side in equal halves and
 * both 44 px tall: "Add to cart" (the − n + stepper once the book is in the cart) and "Buy now"
 * (one-book checkout). In a narrow container the labels shorten to "Add" / "Buy" (index.css).
 */
export function BuyActions({ book }: { book: Book }) {
  const cart = useCart();
  const addToCart = useAddToCart();
  const buyNow = useBuyNow();

  return (
    <div className="buy-actions">
      <div className="grid grid-cols-2 gap-gutter-xs">
        <CartQuantityControl
          book={book}
          quantity={cart.quantityOf(book.id)}
          onAdd={addToCart}
          onQuantity={cart.setQuantity}
          onRemove={cart.remove}
        />
        <button
          type="button"
          onClick={() => buyNow(book)}
          aria-label={`Buy ${book.title} now`}
          className={`inline-flex items-center justify-center w-full h-11 px-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md whitespace-nowrap hover:bg-light-primary-container ${focusRing} transition-colors duration-state-change ease-state-change`}
        >
          <span className="buy-label-long">Buy now</span>
          <span className="buy-label-short">Buy</span>
        </button>
      </div>
    </div>
  );
}
