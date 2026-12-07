/**
 * Google Books Embedded Viewer (https://developers.google.com/books/docs/viewer/developers_guide):
 * renders the pages a publisher made available as a free preview, straight into our DOM (no
 * iframe), so the store's own reader UI can drive it. The pages are served by Google; this app
 * stores only ISBNs.
 */

export interface GoogleBooksViewer {
  load(identifiers: string | string[], onNotFound: () => void, onSuccess: () => void): void;
  nextPage(): void;
  previousPage(): void;
  getPageId(): string | undefined;
  goToPageId(pageId: string): void;
  resize(): void;
  zoomIn(): void;
  zoomOut(): void;
}

export interface GoogleBooks {
  load(opts?: { language?: string }): void;
  setOnLoadCallback(cb: () => void): void;
  DefaultViewer?: new (el: HTMLElement, opts?: { showLinkChrome?: boolean }) => GoogleBooksViewer;
}

declare global {
  interface Window {
    google?: { books?: GoogleBooks };
  }
}

type ReadyBooks = GoogleBooks & Required<Pick<GoogleBooks, 'DefaultViewer'>>;

const SCRIPT_SRC = 'https://www.google.com/books/jsapi.js';
let apiPromise: Promise<ReadyBooks> | null = null;

/** Loads the viewer API once per page; a failed load can be retried. */
export function loadViewerApi(): Promise<ReadyBooks> {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<ReadyBooks>((resolve, reject) => {
    let poll: ReturnType<typeof setInterval> | undefined;
    const done = (books?: ReadyBooks, err?: Error) => {
      clearInterval(poll);
      clearTimeout(giveUp);
      if (books) resolve(books);
      else reject(err);
    };
    // The viewer API replaces `window.google.books`, so always read the current object.
    const loaded = () => {
      const api = window.google?.books;
      if (api?.DefaultViewer) done(api as ReadyBooks);
    };
    const ready = () => {
      const books = window.google?.books;
      if (!books) return done(undefined, new Error('Google Books viewer unavailable'));
      if (books.DefaultViewer) return done(books as ReadyBooks);
      books.load({ language: 'en' });
      books.setOnLoadCallback(loaded);
      // The load callback only fires if it was registered before the page's own load event, which
      // a script added on demand misses: watch for the viewer class instead.
      poll = setInterval(loaded, 100);
    };
    // Some networks block Google silently: don't spin forever.
    const giveUp = setTimeout(() => done(undefined, new Error('The Google Books viewer took too long to load')), 15_000);
    if (window.google?.books) return ready();
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = ready;
    script.onerror = () => done(undefined, new Error('Could not load the Google Books viewer'));
    document.head.appendChild(script);
  }).catch((err) => {
    apiPromise = null;
    throw err;
  });
  return apiPromise;
}
