import { Link } from 'react-router-dom';
import { CoverFan } from './CoverFan';
import { btn } from './ui';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function NotFound() {
  useDocumentTitle('Page not found');
  return (
    <section className="max-w-lg w-full mx-auto px-gutter-md py-section flex-1 flex flex-col items-center justify-center text-center gap-gutter-lg">
      <CoverFan />
      <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface">This page is not on our shelves</h1>
      <p className="font-body text-body-lg text-light-on-surface-variant">The link may be old or mistyped.</p>
      <Link to="/books" className={`${btn.primary} px-8`}>
        Browse books
      </Link>
    </section>
  );
}
