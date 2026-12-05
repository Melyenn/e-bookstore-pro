import type { ReactNode } from 'react';
import { BookCover } from '../../components/BookCover';
import { CoverFan } from '../../components/CoverFan';
import { card } from '../../components/ui';
import { pendingAdd } from '../../lib/pendingAdd';

/**
 * Sign-up / login screen: visual panel with stacked covers on the left, a 440 px form card on
 * the right. If the reader came from "Add to cart", a context banner names the book.
 */
export function AuthLayout({ tagline, bannerVerb, children }: { tagline: string; bannerVerb: string; children: ReactNode }) {
  const pending = pendingAdd.get();
  return (
    <div className="max-w-page w-full mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg md:pt-section md:pb-section flex-1 flex items-center">
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 items-center gap-gutter-xl lg:gap-section">
        <aside
          aria-hidden="true"
          className="hidden lg:flex lg:col-span-6 rounded-xl bg-light-surface-container-low border border-light-outline-variant p-gutter-xl flex-col items-center justify-center text-center gap-gutter-xl min-h-96"
        >
          <CoverFan
            tight
            books={[
              { title: 'Meditations', author: 'Marcus Aurelius', category: 'Philosophy', tone: 'phil' },
              { title: 'Faust', author: 'Goethe', category: 'German Lit', tone: 'essays' },
              { title: 'The Hobbit', author: 'Tolkien', category: 'Fantasy', tone: 'fiction' },
            ]}
          />
          <p className="font-headline text-headline-md text-light-on-surface max-w-sm text-balance">{tagline}</p>
        </aside>
        <div className="lg:col-span-6 flex justify-center">
          <div className={`w-full max-w-form-card ${card} overflow-hidden`}>
            {pending && (
              <div className="bg-light-surface-container-low border-b border-light-outline-variant px-gutter-md md:px-gutter-lg py-gutter-md flex items-center gap-gutter-md">
                <BookCover book={pending} size="thumb" decorative />
                <p className="font-body text-body-md text-light-on-surface">
                  {bannerVerb} to add <span className="font-bold">'{pending.title}'</span> to your cart.
                </p>
              </div>
            )}
            <div className="p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
