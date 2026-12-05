import { useEffect } from 'react';

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} — E-Bookstore Pro` : 'E-Bookstore Pro';
  }, [title]);
}
