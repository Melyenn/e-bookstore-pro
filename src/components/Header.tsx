import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { useCart } from '../features/cart/CartContext';
import { useCatalogSearch } from '../features/catalog/useCatalogSearch';
import { withReturnTo } from '../lib/returnTo';
import { Icon } from './Icon';
import { SearchField } from './SearchField';
import { useToast } from './Toast';
import { focusRing } from './ui';

const pill = `inline-flex items-center justify-center min-h-11 md:min-h-control rounded-full font-label text-label-md ${focusRing} transition-colors duration-state-change ease-state-change`;

export function Header() {
  const { user, status, signOut } = useAuth();
  const { count } = useCart();
  const search = useCatalogSearch();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const here = location.pathname + location.search;

  const cartLabel = `Cart with ${count} ${count === 1 ? 'item' : 'items'}`;
  const cartTo = user ? '/cart' : withReturnTo('/login', '/cart');

  async function handleLogout() {
    await signOut();
    toast({ message: 'You have been logged out.' });
    navigate('/');
  }

  return (
    <>
      <header className="border-b border-light-outline-variant bg-light-surface md:sticky md:top-0 z-30">
        <div className="max-w-wide mx-auto px-gutter-md md:px-gutter-xl py-gutter-xs md:py-0 md:min-h-header flex items-center justify-between gap-gutter-sm md:gap-gutter-lg">
          <Link
            to="/"
            className={`inline-flex items-center min-h-11 md:min-h-control px-1 rounded-sm font-headline text-headline-md text-light-on-surface hover:text-light-primary shrink-0 ${focusRing}`}
          >
            E-Bookstore Pro
          </Link>

          <SearchField
            id="header-search"
            value={search.text}
            onChange={search.onChange}
            onSubmit={search.onSubmit}
            className="hidden md:flex max-w-search"
          />

          <div className="flex items-center justify-end gap-gutter-xs md:gap-gutter-sm shrink-0">
            <Link
              to={cartTo}
              aria-label={cartLabel}
              className={`${pill} gap-1.5 md:gap-2 min-w-11 px-3 md:px-4 py-2 bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:border-light-primary`}
            >
              <Icon name="shopping_bag" className="text-light-primary" />
              <span className="hidden md:inline">Cart</span>
              {count > 0 && (
                <span className="inline-flex items-center justify-center min-w-6 h-6 px-1 md:px-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm tabular-nums">
                  {count}
                </span>
              )}
            </Link>

            {status === 'loading' ? (
              <span className="inline-block w-11 md:w-36 h-11 rounded-full bg-light-surface-container-low animate-pulse" aria-hidden="true" />
            ) : user ? (
              <>
                <Link
                  to="/orders"
                  aria-label="Your orders"
                  aria-current={location.pathname === '/orders' ? 'page' : undefined}
                  className={`${pill} gap-1.5 md:gap-2 min-w-11 px-3 md:px-4 py-2 bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:border-light-primary`}
                >
                  <Icon name="receipt_long" className="text-light-primary" />
                  <span className="hidden md:inline">Orders</span>
                </Link>
                {/* The reader's own page: an icon, with the address they signed up with as its name. */}
                <Link
                  to="/account"
                  title={user.email}
                  aria-label={`Your account (${user.email})`}
                  aria-current={location.pathname === '/account' ? 'page' : undefined}
                  className={`${pill} min-w-11 bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:border-light-primary`}
                >
                  <Icon name="person" className="text-light-primary" />
                </Link>
                {/* Phones have no room for a fourth control: logging out lives on the account page. */}
                <div className="hidden md:inline-flex items-center pl-2 border-l border-light-outline-variant">
                  <button type="button" onClick={handleLogout} className={`${pill} px-3 py-2 text-light-on-surface hover:bg-light-surface-container-low`}>
                    Log out
                  </button>
                </div>
              </>
            ) : (
              <>
                <Link
                  to={withReturnTo('/login', here)}
                  className={`hidden md:inline-flex ${pill} px-4 py-2 text-light-on-surface hover:bg-light-surface-container-low`}
                >
                  Log in
                </Link>
                <Link
                  to={withReturnTo('/signup', here)}
                  className={`hidden md:inline-flex ${pill} px-4 py-2 bg-light-primary text-light-on-primary hover:bg-light-primary-container`}
                >
                  Sign up
                </Link>
                <Link
                  to={withReturnTo('/login', here)}
                  aria-label="Log in"
                  className={`md:hidden ${pill} min-w-11 bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:border-light-primary`}
                >
                  <Icon name="person" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {search.onCatalog && (
        <div className="md:hidden sticky top-0 z-20 h-mobile-search flex items-center bg-light-surface border-b border-light-outline-variant px-gutter-md">
          <SearchField id="mobile-search" value={search.text} onChange={search.onChange} onSubmit={search.onSubmit} inputClassName="min-h-11" />
        </div>
      )}
    </>
  );
}
