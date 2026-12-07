import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { BookDetail } from '../../api/types';
import { Icon } from '../../components/Icon';
import { btn } from '../../components/ui';
import { SampleReader } from './SampleReader';

/** URL hash while the reader is open: the browser's Back button (or a phone's back swipe) closes it. */
const READER_HASH = '#sample';

/**
 * "Read a sample": opens the store's Kindle-style reader full screen, over the book page.
 * When no edition of the book has a publisher preview (`previewIsbns` is empty), says so in its place.
 */
export function BookPreview({ book, className = '' }: { book: BookDetail; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const hasSample = book.previewIsbns.length > 0;
  const open = hasSample && location.hash === READER_HASH;
  const openRef = useRef(open);
  openRef.current = open;

  const openReader = () =>
    navigate({ pathname: location.pathname, search: location.search, hash: READER_HASH }, { state: { openedReader: true } });
  /** Back to the book page: undo our own history entry, or drop the hash if the page was opened on it. */
  const closeReader = () => {
    if (!openRef.current) return;
    if ((location.state as { openedReader?: boolean } | null)?.openedReader) navigate(-1);
    else navigate({ pathname: location.pathname, search: location.search }, { replace: true });
  };

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // The reader itself, not its first button, so arrow keys turn pages straight away.
      d.querySelector<HTMLElement>('[data-reader-root]')?.focus();
    }
    if (!open && d.open) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      d.close();
    }
  }, [open]);

  if (!hasSample)
    return (
      <p className={`flex items-center justify-center gap-2 min-h-11 px-4 py-2 rounded-full border border-dashed border-light-outline-variant font-label text-label-md text-light-on-surface-variant ${className}`}>
        <Icon name="menu_book" className="text-[1.25rem] opacity-60" />
        No free sample for this book
      </p>
    );

  return (
    <>
      <button type="button" onClick={openReader} className={`${btn.secondary} ${className}`} aria-haspopup="dialog">
        <Icon name="menu_book" className="text-[1.25rem]" />
        Read a sample
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="reader-title"
        // Escape: the native dialog closes itself; bring the URL back in step.
        onClose={closeReader}
        className="fixed inset-0 m-0 w-full h-[100dvh] max-w-none max-h-none p-0 border-0 overflow-hidden bg-transparent backdrop:bg-black/60"
      >
        {open && <SampleReader book={book} onClose={closeReader} />}
      </dialog>
    </>
  );
}
