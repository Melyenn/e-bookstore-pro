import { Link, useNavigate } from 'react-router-dom';
import { CoverFan } from '../../components/CoverFan';
import { GenreTile } from '../../components/GenreTile';
import { Icon } from '../../components/Icon';
import { Spinner } from '../../components/Spinner';
import { btn, card } from '../../components/ui';
import { formatPrice } from '../../lib/formatPrice';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { useGenres } from '../catalog/queries';
import { useCart } from './CartContext';
import { CartLine } from './CartLine';

function EmptyCart() {
  const genres = useGenres();
  return (
    <div className="max-w-page w-full mx-auto px-gutter-md md:px-gutter-xl py-section flex-1 flex flex-col justify-center gap-section">
      <section aria-labelledby="empty-cart" className="max-w-lg w-full mx-auto flex flex-col items-center text-center gap-gutter-lg">
        <CoverFan
          books={[
            { title: 'Meditations', author: 'Marcus Aurelius', category: 'Philosophy', tone: 'phil' },
            { title: 'The Hobbit', author: 'J.R.R. Tolkien', category: 'Fantasy', tone: 'fiction' },
            { title: 'Faust', author: 'Goethe', category: 'German Lit', tone: 'essays' },
          ]}
        />
        <div className="flex flex-col gap-gutter-xs">
          <h1 id="empty-cart" className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface">
            Your cart is empty
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant">Find something good to read</p>
        </div>
        <Link to="/books" className={`${btn.primary} px-8`}>
          Browse books
        </Link>
      </section>
      <section aria-label="Start with a genre" className="pt-gutter-xl border-t border-light-outline-variant grid grid-cols-2 md:grid-cols-4 gap-gutter-md">
        {['Literary Fiction', 'Classics', 'Science Fiction', 'German Literature'].map((g) => (
          <GenreTile key={g} genre={g} count={genres.data?.counts[g]} large />
        ))}
      </section>
    </div>
  );
}

export function CartPage() {
  const cart = useCart();
  const navigate = useNavigate();
  useDocumentTitle('Your cart');

  if (!cart.ready) return <Spinner label="Loading your cart…" />;
  if (cart.items.length === 0) return <EmptyCart />;

  const empty = cart.items.length === 0;
  return (
    <div className="max-w-page w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg md:pt-section md:pb-section flex flex-col gap-gutter-lg md:gap-gutter-xl">
      <div className="flex items-baseline justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-md">
        <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface tabular-nums">
          Your cart ({cart.count} {cart.count === 1 ? 'book' : 'books'})
        </h1>
      </div>

      <div className="flex flex-col lg:flex-row items-start justify-between gap-gutter-xl lg:gap-section">
        <section className="w-full lg:max-w-col-main flex flex-col gap-gutter-md" aria-label="Cart items">
          {cart.items.map((item) => (
            <CartLine key={item.bookId} item={item} onQuantity={cart.setQuantity} onRemove={cart.remove} />
          ))}
          <div className="pt-gutter-sm">
            <Link to="/books" className={btn.link}>
              <Icon name="arrow_back" />
              Continue browsing
            </Link>
          </div>
        </section>

        <aside className={`w-full lg:max-w-col-side lg:sticky lg:top-24 ${card} p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg`} aria-label="Order summary">
          <h2 className="font-headline text-headline-md text-light-on-surface">Order summary</h2>
          <div className="flex flex-col gap-gutter-sm border-y border-light-outline-variant py-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-md text-light-on-surface-variant">Subtotal</span>
              <span className="font-body text-body-md text-light-on-surface tabular-nums" data-testid="cart-subtotal">
                {formatPrice(cart.subtotalCents)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-gutter-sm pt-gutter-xs">
              <span className="font-headline text-headline-md text-light-on-surface">Total</span>
              <span className="font-headline text-total-lg text-light-primary tabular-nums" data-testid="cart-total" aria-live="polite">
                {formatPrice(cart.subtotalCents)}
              </span>
            </div>
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <button type="button" disabled={empty} onClick={() => navigate('/checkout')} className={`${btn.primary} w-full`}>
              Go to checkout
            </button>
            <div className="flex items-center justify-center gap-1.5 text-light-on-surface-variant text-center">
              <Icon name="lock" className="text-light-primary" />
              <span className="font-body text-body-md">Secure payment with Stripe (test mode)</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
