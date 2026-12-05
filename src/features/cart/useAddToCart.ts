import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Book } from '../../api/types';
import { pendingAdd } from '../../lib/pendingAdd';
import { withReturnTo } from '../../lib/returnTo';
import { useAuth } from '../auth/AuthContext';
import { useCart } from './CartContext';

/**
 * "Add to cart" for any book card. Guests are sent to sign up (UC5); the book is remembered
 * and added automatically once they are logged in, then they return to this page.
 */
export function useAddToCart() {
  const { status } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const location = useLocation();

  return useCallback(
    (book: Book) => {
      if (status === 'authenticated') {
        cart.add(book);
        return;
      }
      pendingAdd.set(book);
      navigate(withReturnTo('/signup', location.pathname + location.search));
    },
    [status, cart, navigate, location.pathname, location.search],
  );
}

/**
 * "Buy now": go straight to checkout for this one book (`/checkout?buy=<id>`), without adding it
 * to the cart or paying for the rest of the cart. Guests sign up first and land on that checkout.
 */
export function useBuyNow() {
  const { status } = useAuth();
  const navigate = useNavigate();

  return useCallback(
    (book: Book) => {
      const to = `/checkout?buy=${book.id}`;
      navigate(status === 'authenticated' ? to : withReturnTo('/signup', to));
    },
    [status, navigate],
  );
}
