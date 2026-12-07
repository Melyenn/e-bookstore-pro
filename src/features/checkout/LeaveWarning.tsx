import { useEffect, useRef } from 'react';
import { Icon } from '../../components/Icon';
import { btn, card } from '../../components/ui';

/**
 * Asked before the reader navigates away from a checkout they have filled in but not paid for:
 * the delivery details only reach us with the order, so leaving loses them.
 */
export function LeaveWarning({ open, onStay, onLeave }: { open: boolean; onStay: () => void; onLeave: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stayButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      stayButton.current?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="leave-warning-title"
      // Esc means "I didn't mean to leave".
      onCancel={(e) => {
        e.preventDefault();
        onStay();
      }}
      className={`${card} max-w-md w-[calc(100%-2rem)] p-gutter-lg backdrop:bg-black/40 open:animate-surface-in text-light-on-surface`}
    >
      <div className="flex flex-col gap-gutter-md">
        <h2 id="leave-warning-title" className="flex items-start gap-gutter-sm font-headline text-headline-md text-light-on-surface">
          <Icon name="error" className="text-light-error shrink-0 mt-1" />
          Leave without finishing your order?
        </h2>
        <p className="font-body text-body-md text-light-on-surface-variant">
          You have filled in your delivery details, but the order has not been paid for yet. If you leave this page now, what you typed is lost and
          you will have to enter it again.
        </p>
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-gutter-sm">
          <button type="button" className={btn.secondary} onClick={onLeave}>
            Leave anyway
          </button>
          <button type="button" ref={stayButton} className={btn.primary} onClick={onStay}>
            Stay on this page
          </button>
        </div>
      </div>
    </dialog>
  );
}
