import { AppView, BookProduct, extractAsciiBookSlug, getBookSlug } from '../types/store';

export interface ParsedRoute {
  view: AppView;
  bookSlug: string | null;
  authorSlug: string | null;
  focusedNewsId: string | null;
}

export function parseAppUrl(rawUrl: string): ParsedRoute {
  const [rawPathAndQuery, rawHash = ''] = (rawUrl || '/').split('#');
  const rawPathname = rawPathAndQuery.split('?')[0] || '/';
  const trimmed = rawPathname.replace(/\/+$/, '') || '/';
  const clean = trimmed === '/index.html' ? '/' : trimmed;

  const decodedHash = rawHash.trim() ? safeDecodeUri(rawHash.trim()) : null;

  if (clean === '/books') {
    return { view: 'books', bookSlug: null, authorSlug: null, focusedNewsId: null };
  }
  if (clean.startsWith('/books/')) {
    const slug = safeDecodeUri(clean.slice('/books/'.length)).trim();
    if (slug) {
      return { view: 'product', bookSlug: slug, authorSlug: null, focusedNewsId: null };
    }
    return { view: 'books', bookSlug: null, authorSlug: null, focusedNewsId: null };
  }
  if (clean === '/contact' || clean === '/authors') {
    return { view: 'contact', bookSlug: null, authorSlug: null, focusedNewsId: null };
  }
  if (clean.startsWith('/contact/')) {
    const slug = safeDecodeUri(clean.slice('/contact/'.length)).trim();
    return { view: 'contact', bookSlug: null, authorSlug: slug || null, focusedNewsId: null };
  }
  if (clean.startsWith('/authors/')) {
    const slug = safeDecodeUri(clean.slice('/authors/'.length)).trim();
    return { view: 'contact', bookSlug: null, authorSlug: slug || null, focusedNewsId: null };
  }
  if (clean === '/news') {
    return { view: 'news', bookSlug: null, authorSlug: null, focusedNewsId: decodedHash };
  }
  if (clean === '/about') {
    return { view: 'about', bookSlug: null, authorSlug: null, focusedNewsId: null };
  }
  if (clean === '/terms') {
    return { view: 'terms', bookSlug: null, authorSlug: null, focusedNewsId: null };
  }
  if (clean === '/privacy') {
    return { view: 'privacy', bookSlug: null, authorSlug: null, focusedNewsId: null };
  }
  if (clean === '/account') {
    return { view: 'account', bookSlug: null, authorSlug: null, focusedNewsId: null };
  }
  if (clean === '/admin') {
    return { view: 'admin', bookSlug: null, authorSlug: null, focusedNewsId: null };
  }
  if (clean === '/') {
    return { view: 'home', bookSlug: null, authorSlug: null, focusedNewsId: null };
  }
  return { view: 'not-found', bookSlug: null, authorSlug: null, focusedNewsId: null };
}

function safeDecodeUri(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function findBookBySlug(
  books: BookProduct[],
  selectedBookSlug: string | null
): BookProduct | null {
  if (!selectedBookSlug) return null;
  const target = selectedBookSlug.toLowerCase();
  // A book's own address always wins over another book's title or id fallback
  return (
    books.find((b) => getBookSlug(b).toLowerCase() === target) ??
    books.find((b) => b.id.toLowerCase() === target) ??
    books.find((b) => extractAsciiBookSlug(b.title) === target) ??
    null
  );
}
