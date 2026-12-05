import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import type { Book } from '../../api/types';
import { useToast } from '../../components/Toast';
import { pendingAdd } from '../../lib/pendingAdd';
import { local } from '../../lib/storage';
import { useAuth } from '../auth/AuthContext';
import {
  addBook,
  cartCount,
  cartReducer,
  cartSubtotalCents,
  sanitizeStoredCart,
  type CartAction,
  type CartItem,
} from './cartReducer';

interface CartValue {
  items: CartItem[];
  count: number;
  subtotalCents: number;
  /** True once the logged-in user's cart has been read from storage. */
  ready: boolean;
  /** Adds one copy; `silent` skips the "Added to cart" toast (e.g. Buy now goes straight to checkout). */
  add: (book: Book, opts?: { silent?: boolean }) => void;
  setQuantity: (bookId: number, quantity: number) => void;
  remove: (bookId: number) => void;
  clear: () => void;
  has: (bookId: number) => boolean;
  /** Copies of this book in the cart (0 if none). */
  quantityOf: (bookId: number) => number;
}

const CartContext = createContext<CartValue | null>(null);
const storageKey = (userId: string) => `cart:${userId}`;

/** `owner` is the user whose cart is in state; storage is only written once it matches. */
interface State {
  owner: string | null;
  items: CartItem[];
}
type Action = CartAction | { type: 'loadFor'; owner: string | null; items: CartItem[] };

function reducer(state: State, action: Action): State {
  if (action.type === 'loadFor') return { owner: action.owner, items: action.items };
  return { ...state, items: cartReducer(state.items, action) };
}

/**
 * Cart lives in client state + localStorage, scoped to the logged-in user (`cart:<userId>`).
 * When a user logs in, their cart is loaded and any pending guest "Add to cart" is applied.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const toast = useToast();
  const [{ owner, items }, dispatch] = useReducer(reducer, { owner: null, items: [] });

  useEffect(() => {
    if (!user) {
      dispatch({ type: 'loadFor', owner: null, items: [] });
      return;
    }
    let next = sanitizeStoredCart(local.get(storageKey(user.id)));
    const pending = pendingAdd.get();
    if (pending) {
      next = addBook(next, pending);
      pendingAdd.clear();
      toast({ message: `Added '${pending.title}' to your cart`, action: { label: 'View cart', to: '/cart' } });
    }
    dispatch({ type: 'loadFor', owner: user.id, items: next });
  }, [user, toast]);

  // Persist after every change, but only once the right user's cart is loaded.
  useEffect(() => {
    if (user && owner === user.id) local.set(storageKey(user.id), items);
  }, [items, owner, user]);

  const add = useCallback(
    (book: Book, opts?: { silent?: boolean }) => {
      dispatch({ type: 'add', book });
      if (!opts?.silent) toast({ message: `Added '${book.title}' to your cart`, action: { label: 'View cart', to: '/cart' } });
    },
    [toast],
  );

  const setQuantity = useCallback((bookId: number, quantity: number) => dispatch({ type: 'setQuantity', bookId, quantity }), []);
  const remove = useCallback((bookId: number) => dispatch({ type: 'remove', bookId }), []);

  const value = useMemo<CartValue>(
    () => ({
      items,
      count: cartCount(items),
      subtotalCents: cartSubtotalCents(items),
      ready: Boolean(user && owner === user.id),
      add,
      setQuantity,
      remove,
      clear: () => dispatch({ type: 'clear' }),
      has: (bookId) => items.some((i) => i.bookId === bookId),
      quantityOf: (bookId) => items.find((i) => i.bookId === bookId)?.quantity ?? 0,
    }),
    [items, add, setQuantity, remove, user, owner],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
