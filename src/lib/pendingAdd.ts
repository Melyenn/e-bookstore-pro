import type { Book } from '../api/types';
import { session } from './storage';

/**
 * The book a guest clicked "Add to cart" on. Kept in sessionStorage so it survives the
 * trip through login/sign-up (and a refresh), then added once the user is authenticated.
 */
const KEY = 'pendingAdd';

export const pendingAdd = {
  get: () => session.get<Book>(KEY),
  set: (book: Book) => session.set(KEY, book),
  clear: () => session.set(KEY, null),
};
