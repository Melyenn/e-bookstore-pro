import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';

interface ToastData {
  id: number;
  message: string;
  action?: { label: string; to: string };
}

const ToastContext = createContext<(t: Omit<ToastData, 'id'>) => void>(() => {});

export const useToast = () => useContext(ToastContext);

/** Calm, non-blocking toast (design: bottom-right on desktop, full-width bottom bar on mobile). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastData | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const show = useCallback((t: Omit<ToastData, 'id'>) => {
    setToast({ ...t, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer.current);
  }, [toast]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 sm:inset-x-auto sm:right-6 sm:bottom-6 z-40">
        {toast && (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center justify-between gap-gutter-md px-4 sm:px-5 py-2.5 sm:py-3 rounded-lg bg-light-inverse-surface text-light-inverse-on-surface shadow-md border border-light-outline animate-surface-in"
          >
            <div className="flex items-center gap-gutter-sm min-w-0">
              <Icon name="check_circle" className="text-light-inverse-primary shrink-0" />
              <span className="font-body text-body-md truncate">{toast.message}</span>
            </div>
            <div className="flex items-center shrink-0">
              {toast.action && (
                <Link
                  to={toast.action.to}
                  onClick={() => setToast(null)}
                  className="inline-flex items-center min-h-11 px-2 font-label text-label-md text-light-inverse-primary underline underline-offset-4 hover:text-light-inverse-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-inverse-primary rounded-sm"
                >
                  {toast.action.label}
                </Link>
              )}
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="inline-flex items-center justify-center min-w-11 min-h-11 rounded-full text-light-inverse-on-surface/80 hover:text-light-inverse-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-inverse-primary"
              >
                <Icon name="close" className="text-[1.25rem]" />
              </button>
            </div>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
