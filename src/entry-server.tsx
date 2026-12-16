import React from 'react';
import { renderToString } from 'react-dom/server';
import {
  fetchMediaAssetRest,
  fetchSsrStorefrontData,
  type StoredMediaAsset,
} from '../server/firestoreRest';
import App from './App';
import { STARTER_CATALOG } from './data/catalogSeed';
import type { InitialStorefrontData } from './types/store';
import { findBookBySlug, parseAppUrl } from './utils/routing';
import { buildRouteSeo, renderSeoHeadTags } from './utils/seo';

export interface SsrRenderResult {
  appHtml: string;
  seoTagsHtml: string;
  initialData: InitialStorefrontData;
}

export async function getMediaAsset(
  mediaId: string
): Promise<StoredMediaAsset | null> {
  return fetchMediaAssetRest(mediaId);
}

export async function renderRequest(
  url: string,
  origin: string
): Promise<SsrRenderResult> {
  const initialData = await fetchSsrStorefrontData();
  const parsed = parseAppUrl(url);
  const effectiveCatalog = initialData.hasCloudProducts
    ? initialData.products
    : STARTER_CATALOG;
  const activeBooks = effectiveCatalog.filter((b) => b.isActive);
  const selectedBook = findBookBySlug(effectiveCatalog, parsed.bookSlug);

  const seo = buildRouteSeo({
    view: parsed.view,
    selectedBook,
    selectedAuthorSlug: parsed.authorSlug,
    books: activeBooks,
    pathname: url,
    origin,
  });

  const appHtml = renderToString(
    <App initialPath={url} initialData={initialData} />
  );

  return {
    appHtml,
    seoTagsHtml: renderSeoHeadTags(seo),
    initialData,
  };
}
