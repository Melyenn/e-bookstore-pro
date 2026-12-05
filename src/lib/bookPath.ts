/** Readable book URL: `/books/13-the-hobbit`. Only the leading id matters when the link is opened. */
export function bookPath(book: { id: number; title: string }): string {
  const slug = book.title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `/books/${book.id}${slug ? `-${slug}` : ''}`;
}

/** `13-the-hobbit` → 13; anything without a leading positive id → null. */
export function parseBookId(param: string | undefined): number | null {
  const m = /^(\d+)(?:-|$)/.exec(param ?? '');
  const id = m ? Number(m[1]) : NaN;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
