import { renderToString } from 'react-dom/server';
import {
  fetchMediaAssetRest,
  fetchSsrStorefrontData,
  type StoredMediaAsset,
} from '../server/firestoreRest';
import { injectPageIntoTemplate } from '../server/htmlTemplate';
import App from './App';
import type { InitialStorefrontData } from './types/store';
import { getAuthorPath, getBookSlug, slugifyAuthorName } from './types/store';
import { findBookBySlug, parseAppUrl } from './utils/routing';
import { buildRouteSeo, renderSeoHeadTags } from './utils/seo';

export interface SsrPageResult {
  /** 404 for pages that do not exist, 503 when Firestore could not say whether they do. */
  status: 200 | 404 | 503;
  /** False when some storefront data was unavailable, so the page must not be cached. */
  complete: boolean;
  html: string;
}

export const MEDIA_PATH_RE = /^\/media\/([^/]+)\/?$/;

export async function getMediaAsset(
  mediaId: string
): Promise<StoredMediaAsset | null> {
  return fetchMediaAssetRest(mediaId);
}

export async function loadStorefrontData(): Promise<InitialStorefrontData> {
  return fetchSsrStorefrontData();
}

export function isStorefrontDataComplete(data: InitialStorefrontData): boolean {
  return data.productsLoaded && data.newsLoaded && data.settingsLoaded;
}

/** Paths of every page that depends on the catalog, one per book and author. */
export function listCatalogRoutes(data: InitialStorefrontData): {
  books: string[];
  authors: string[];
} {
  const books = new Set<string>();
  const authors = new Set<string>();
  for (const book of data.products) {
    if (!book.isActive) continue;
    books.add(`/books/${encodeURIComponent(getBookSlug(book))}`);
    authors.add(getAuthorPath(slugifyAuthorName(book.author?.trim() || 'h1 Editorial')));
  }
  return { books: Array.from(books), authors: Array.from(authors) };
}

export async function renderPage(
  url: string,
  origin: string,
  template: string,
  preloaded?: InitialStorefrontData
): Promise<SsrPageResult> {
  const initialData = preloaded ?? (await fetchSsrStorefrontData());
  const parsed = parseAppUrl(url);
  const activeBooks = initialData.products.filter((b) => b.isActive);
  const selectedBook = findBookBySlug(activeBooks, parsed.bookSlug);

  const authorSlug = parsed.authorSlug?.toLowerCase();
  const isMissingBook = parsed.view === 'product' && !selectedBook;
  const isMissingAuthor = Boolean(
    authorSlug &&
      !activeBooks.some(
        (b) => slugifyAuthorName(b.author?.trim() || 'h1 Editorial') === authorSlug
      )
  );

  let status: SsrPageResult['status'] = 200;
  if (parsed.view === 'not-found') {
    status = 404;
  } else if (isMissingBook || isMissingAuthor) {
    status = initialData.productsLoaded ? 404 : 503;
  }

  const seoTagsHtml = renderSeoHeadTags(
    buildRouteSeo({
      view: parsed.view,
      selectedBook,
      selectedAuthorSlug: parsed.authorSlug,
      books: activeBooks,
      catalogReady: initialData.productsLoaded,
      pathname: url,
      origin,
    })
  );
  const appHtml = renderToString(
    <App initialPath={url} initialData={initialData} />
  );

  return {
    status,
    complete: isStorefrontDataComplete(initialData),
    html: injectPageIntoTemplate(template, { appHtml, seoTagsHtml, initialData }, url),
  };
}
