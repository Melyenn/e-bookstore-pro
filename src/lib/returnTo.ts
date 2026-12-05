/** Only same-site relative paths are accepted, to prevent open redirects (DESIGN §6.2). */
export function safeReturnTo(value: string | null | undefined, fallback = '/books'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  if (value.startsWith('/login') || value.startsWith('/signup')) return fallback;
  return value;
}

export function withReturnTo(path: '/login' | '/signup', returnTo: string): string {
  return `${path}?returnTo=${encodeURIComponent(returnTo)}`;
}
