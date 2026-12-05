import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useDebouncedValue } from '../../lib/useDebouncedValue';

/**
 * Search text shared by the header search fields. On /books it updates `?q=` live
 * (300 ms debounce, page reset to 1); elsewhere Enter takes the reader to /books?q=…
 */
export function useCatalogSearch() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const onCatalog = pathname === '/books';
  const urlQ = onCatalog ? (params.get('q') ?? '') : '';

  const [text, setText] = useState(urlQ);
  const dirty = useRef(false);
  const debounced = useDebouncedValue(text, 300);

  // URL → field (back button, "Clear search", navigation from another page).
  useEffect(() => {
    if (!dirty.current) setText(urlQ);
  }, [urlQ]);

  // Field → URL, only for edits the reader actually made.
  useEffect(() => {
    if (!onCatalog || !dirty.current) return;
    dirty.current = false;
    if (debounced.trim() === urlQ) return;
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (debounced.trim()) next.set('q', debounced.trim());
        else next.delete('q');
        next.delete('page');
        return next;
      },
      { replace: true },
    );
  }, [debounced, onCatalog, urlQ, setParams]);

  const onChange = useCallback((v: string) => {
    dirty.current = true;
    setText(v);
  }, []);

  const onSubmit = useCallback(() => {
    const q = text.trim();
    dirty.current = false;
    if (onCatalog) {
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        if (q) next.set('q', q);
        else next.delete('q');
        next.delete('page');
        return next;
      });
    } else {
      navigate(q ? `/books?q=${encodeURIComponent(q)}` : '/books');
    }
  }, [text, onCatalog, setParams, navigate]);

  return { text, onChange, onSubmit, onCatalog };
}
