/**
 * Collects the ISBNs each catalog book needs for its "Read a sample" preview and writes them to
 * data/books.json as `preview_isbns`.
 *
 * The sample pages come from Google Books (its Embedded Viewer, shown inside the store's own
 * Kindle-style reader): they are the pages the publisher made available as a free preview. We never
 * copy book text into this repo — these books are in copyright — we only store identifiers.
 *
 * 1. Open Library (search API) gives every ISBN-13 of the book's work.
 * 2. Google Books' public View API (the endpoint the Embedded Viewer itself calls) says which of
 *    those editions has an embeddable preview. Only those are kept, best first; a book with none
 *    gets an empty list and the store hides its "Read a sample" button.
 *
 * Preview rights can differ by country; the check runs from wherever this script runs.
 *
 *   npm run fetch:previews            # only books that have no ISBNs yet
 *   npm run fetch:previews -- --all   # refresh every book
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const FILE = path.join(__dirname, '..', 'data', 'books.json');
const MAX_ISBNS = 5;
const VIEW_API_BATCH = 20;
const UA = 'ebookstore-pro-catalog-script/1.0';

interface CatalogBook {
  id: number;
  title: string;
  author: string;
  preview_isbns?: string[];
}

interface OlDoc {
  title?: string;
  author_name?: string[];
  isbn?: string[];
  language?: string[];
  edition_count?: number;
}

/** Lower-case words, no leading article, subtitle or series: "Fourth Wing (The Empyrean Book 1)" → "fourth wing". */
const norm = (s: string) =>
  s
    .split(/[:(]/)[0]
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^(the|a|an) /, '');

/** Valid ISBN-13 checksum. */
function isIsbn13(s: string): boolean {
  if (!/^97[89]\d{10}$/.test(s)) return false;
  const sum = [...s].reduce((acc, d, i) => acc + Number(d) * (i % 2 ? 3 : 1), 0);
  return sum % 10 === 0;
}

/** English-language editions first: 978-0 / 978-1 prefixes, then any other ISBN-13. */
function rankIsbns(isbns: string[]): string[] {
  const valid = [...new Set(isbns.filter(isIsbn13))];
  const score = (s: string) => (s.startsWith('9780') || s.startsWith('9781') ? 0 : 1);
  return valid.sort((a, b) => score(a) - score(b) || a.localeCompare(b));
}

async function search(params: Record<string, string>): Promise<OlDoc[]> {
  const qs = new URLSearchParams({ ...params, limit: '5', fields: 'title,author_name,isbn,language,edition_count' });
  const res = await fetch(`https://openlibrary.org/search.json?${qs}`, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Open Library answered ${res.status}`);
  return ((await res.json()) as { docs: OlDoc[] }).docs;
}

async function lookup(book: CatalogBook): Promise<string[]> {
  // Fielded search first; a free-text search finds works whose stored title differs ("Wager").
  let docs = await search({ title: book.title, author: book.author });
  if (!docs.some((d) => d.title && norm(d.title) === norm(book.title))) docs = await search({ q: `${book.title} ${book.author}` });
  // The work whose title matches exactly (not a box set or a companion), most editions first.
  const want = norm(book.title);
  const match = docs
    .filter((d) => d.title && norm(d.title) === want && d.isbn?.length)
    .sort((a, b) => (b.edition_count ?? 0) - (a.edition_count ?? 0))[0];
  return match ? rankIsbns(match.isbn!) : [];
}

interface ViewApiEntry {
  preview?: 'noview' | 'partial' | 'full';
  embeddable?: boolean;
}

/** The ISBNs (in the given order) whose edition the Google Books viewer can show a sample of. */
async function withSample(isbns: string[]): Promise<string[]> {
  const ok = new Set<string>();
  for (let i = 0; i < isbns.length; i += VIEW_API_BATCH) {
    const keys = isbns.slice(i, i + VIEW_API_BATCH).map((s) => `ISBN:${s}`).join(',');
    const res = await fetch(`https://books.google.com/books?jscmd=viewapi&bibkeys=${keys}&callback=cb`, { headers: { 'User-Agent': UA } });
    if (!res.ok) throw new Error(`Google Books View API answered ${res.status}`);
    const body = await res.text();
    const json = body.slice(body.indexOf('(') + 1, body.lastIndexOf(')')); // JSONP → JSON
    const data = JSON.parse(json || '{}') as Record<string, ViewApiEntry>;
    for (const [key, v] of Object.entries(data)) {
      if (v.embeddable && (v.preview === 'partial' || v.preview === 'full')) ok.add(key.replace('ISBN:', ''));
    }
  }
  return isbns.filter((s) => ok.has(s)).slice(0, MAX_ISBNS);
}

async function main() {
  const refreshAll = process.argv.includes('--all');
  const catalog = JSON.parse(await readFile(FILE, 'utf8')) as { books: CatalogBook[] } & Record<string, unknown>;
  for (const book of catalog.books) {
    if (!refreshAll && book.preview_isbns?.length) continue;
    try {
      const all = await lookup(book);
      book.preview_isbns = await withSample(all);
      const n = book.preview_isbns.length;
      console.log(`${n ? '✓' : '✗'} ${book.title} — ${n} of ${all.length} edition(s) have a sample`);
    } catch (err) {
      console.warn(`! ${book.title}: ${(err as Error).message}`);
    }
    await new Promise((r) => setTimeout(r, 400)); // be polite to Open Library
  }
  // Keep each ISBN list on one line so the data file stays easy to read and diff.
  const json = JSON.stringify(catalog, null, 2).replace(/"preview_isbns": \[([^\]]*)\]/g, (_m, inner: string) =>
    `"preview_isbns": [${inner.split(',').map((s) => s.trim()).filter(Boolean).join(', ')}]`,
  );
  await writeFile(FILE, `${json}\n`);
  const found = catalog.books.filter((b) => b.preview_isbns?.length).length;
  console.log(`\n${found}/${catalog.books.length} books have a sample. Run \`npm run seed\` to load them.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
