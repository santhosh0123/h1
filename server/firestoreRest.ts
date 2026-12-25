import fs from 'node:fs';
import path from 'node:path';
import bundledFirebaseConfig from '../firebase-applet-config.json';
import { DEFAULT_STOREFRONT_SETTINGS } from '../src/data/defaults';
import {
  mapNewsDoc,
  mapProductDoc,
  mapStorefrontSettingsData,
} from '../src/data/mappers';
import type {
  BookProduct,
  InitialStorefrontData,
  NewsPost,
  StorefrontSettings,
} from '../src/types/store';

interface FirebaseAppletConfig {
  projectId: string;
  apiKey?: string;
  firestoreDatabaseId?: string;
}

interface FirestoreValue {
  nullValue?: null;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
  stringValue?: string;
  arrayValue?: { values?: FirestoreValue[] };
  mapValue?: { fields?: Record<string, FirestoreValue> };
}

interface FirestoreDocument {
  name?: string;
  fields?: Record<string, FirestoreValue>;
}

function readFirebaseConfig(): FirebaseAppletConfig | null {
  try {
    // Serverless hosts do not ship the JSON file next to the bundle, so fall back to the built-in copy
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const parsed: FirebaseAppletConfig = fs.existsSync(configPath)
      ? (JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig)
      : bundledFirebaseConfig;
    if (
      !parsed.projectId ||
      parsed.projectId === 'remixed-project-id' ||
      parsed.firestoreDatabaseId === 'remixed-firestore-database-id'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function decodeFirestoreValue(value: FirestoreValue | undefined): unknown {
  if (!value || typeof value !== 'object') return undefined;
  if ('nullValue' in value) return null;
  if ('booleanValue' in value) return Boolean(value.booleanValue);
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('timestampValue' in value) return value.timestampValue;
  if ('stringValue' in value) return value.stringValue;
  if ('arrayValue' in value) {
    const arr = value.arrayValue?.values ?? [];
    return arr.map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in value) {
    return decodeFirestoreFields(value.mapValue?.fields);
  }
  return undefined;
}

function decodeFirestoreFields(
  fields: Record<string, FirestoreValue> | undefined
): Record<string, unknown> {
  if (!fields) return {};
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(fields)) {
    const decoded = decodeFirestoreValue(val);
    if (decoded !== undefined) {
      result[key] = decoded;
    }
  }
  return result;
}

function extractDocId(name: string | undefined): string {
  if (!name) return '';
  const parts = name.split('/');
  return parts[parts.length - 1] || '';
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 3500
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPublicSettingsRest(
  baseUrl: string,
  apiKeyQuery: string
): Promise<{ settings: StorefrontSettings; loaded: boolean }> {
  try {
    const res = await fetchJsonWithTimeout(
      `${baseUrl}/documents/settings/storefront${apiKeyQuery}`,
      { method: 'GET' }
    );
    if (!res.ok) {
      return { settings: DEFAULT_STOREFRONT_SETTINGS, loaded: res.status === 404 };
    }
    const doc = (await res.json()) as FirestoreDocument;
    if (!doc.fields) {
      return { settings: DEFAULT_STOREFRONT_SETTINGS, loaded: true };
    }
    return {
      settings: mapStorefrontSettingsData(decodeFirestoreFields(doc.fields)),
      loaded: true,
    };
  } catch {
    return { settings: DEFAULT_STOREFRONT_SETTINGS, loaded: false };
  }
}

/** Resolves to null when the catalog could not be read, so callers can tell that from "no books". */
async function fetchPublicProductsRest(
  baseUrl: string,
  apiKeyQuery: string
): Promise<BookProduct[] | null> {
  try {
    const res = await fetchJsonWithTimeout(
      `${baseUrl}/documents:runQuery${apiKeyQuery}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'products' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'isActive' },
                op: 'EQUAL',
                value: { booleanValue: true },
              },
            },
          },
        }),
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ document?: FirestoreDocument }>;
    if (!Array.isArray(rows)) return null;
    return rows
      .filter((row) => Boolean(row.document?.fields))
      .map((row) => {
        const doc = row.document!;
        return mapProductDoc(extractDocId(doc.name), decodeFirestoreFields(doc.fields));
      });
  } catch {
    return null;
  }
}

/** Resolves to null when news could not be read, so callers can tell that from "no news". */
async function fetchPublicNewsRest(
  baseUrl: string,
  apiKeyQuery: string
): Promise<NewsPost[] | null> {
  try {
    const res = await fetchJsonWithTimeout(
      `${baseUrl}/documents:runQuery${apiKeyQuery}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'news' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'isPublished' },
                op: 'EQUAL',
                value: { booleanValue: true },
              },
            },
          },
        }),
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ document?: FirestoreDocument }>;
    if (!Array.isArray(rows)) return null;
    return rows
      .filter((row) => Boolean(row.document?.fields))
      .map((row) => {
        const doc = row.document!;
        return mapNewsDoc(extractDocId(doc.name), decodeFirestoreFields(doc.fields));
      })
      .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));
  } catch {
    return null;
  }
}

export async function fetchSsrStorefrontData(): Promise<InitialStorefrontData> {
  const ssrYear = new Date().getFullYear();
  const config = readFirebaseConfig();
  if (!config) {
    return {
      products: [],
      hasCloudProducts: false,
      productsLoaded: true,
      news: [],
      hasCloudNews: false,
      newsLoaded: true,
      settings: DEFAULT_STOREFRONT_SETTINGS,
      settingsLoaded: true,
      ssrYear,
    };
  }

  const databaseId = config.firestoreDatabaseId || '(default)';
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    config.projectId
  )}/databases/${encodeURIComponent(databaseId)}`;
  const apiKeyQuery = config.apiKey
    ? `?key=${encodeURIComponent(config.apiKey)}`
    : '';

  const [settingsResult, products, news] = await Promise.all([
    fetchPublicSettingsRest(baseUrl, apiKeyQuery),
    fetchPublicProductsRest(baseUrl, apiKeyQuery),
    fetchPublicNewsRest(baseUrl, apiKeyQuery),
  ]);

  return {
    products: products ?? [],
    hasCloudProducts: Boolean(products?.length),
    productsLoaded: products !== null,
    news: news ?? [],
    hasCloudNews: Boolean(news?.length),
    newsLoaded: news !== null,
    settings: settingsResult.settings,
    settingsLoaded: settingsResult.loaded,
    ssrYear,
  };
}

const ALLOWED_MEDIA_CONTENT_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
]);

const MAX_MEDIA_BYTES = 690000;

function matchesImageMagicBytes(contentType: string, buffer: Buffer): boolean {
  if (buffer.length < 12) return false;
  switch (contentType) {
    case 'image/jpeg':
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/png':
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case 'image/gif':
      return (
        buffer[0] === 0x47 &&
        buffer[1] === 0x49 &&
        buffer[2] === 0x46 &&
        buffer[3] === 0x38 &&
        (buffer[4] === 0x37 || buffer[4] === 0x39) &&
        buffer[5] === 0x61
      );
    case 'image/webp':
      return (
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case 'image/avif':
      return (
        buffer.subarray(4, 8).toString('ascii') === 'ftyp' &&
        (buffer.subarray(8, 12).toString('ascii') === 'avif' ||
          buffer.subarray(8, 12).toString('ascii') === 'avis' ||
          buffer.subarray(8, 12).toString('ascii') === 'mif1')
      );
    default:
      return false;
  }
}

export interface StoredMediaAsset {
  contentType: string;
  buffer: Buffer;
}

export async function fetchMediaAssetRest(
  mediaId: string
): Promise<StoredMediaAsset | null> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(mediaId)) {
    return null;
  }

  const config = readFirebaseConfig();
  if (!config) return null;

  const databaseId = config.firestoreDatabaseId || '(default)';
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    config.projectId
  )}/databases/${encodeURIComponent(databaseId)}`;
  const apiKeyQuery = config.apiKey
    ? `?key=${encodeURIComponent(config.apiKey)}`
    : '';

  const res = await fetchJsonWithTimeout(
    `${baseUrl}/documents/media/${encodeURIComponent(mediaId)}${apiKeyQuery}`,
    { method: 'GET' },
    6000
  );
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Media lookup failed with status ${res.status}.`);
  }

  const doc = (await res.json()) as FirestoreDocument;
  if (!doc.fields) return null;
  const data = decodeFirestoreFields(doc.fields);
  const contentType =
    typeof data.contentType === 'string' ? data.contentType.toLowerCase() : '';
  const dataBase64 = typeof data.dataBase64 === 'string' ? data.dataBase64 : '';
  if (
    !ALLOWED_MEDIA_CONTENT_TYPES.has(contentType) ||
    !dataBase64 ||
    dataBase64.length > 920000
  ) {
    return null;
  }
  const buffer = Buffer.from(dataBase64, 'base64');
  if (
    buffer.length === 0 ||
    buffer.length > MAX_MEDIA_BYTES ||
    !matchesImageMagicBytes(contentType, buffer)
  ) {
    return null;
  }

  return { contentType, buffer };
}
