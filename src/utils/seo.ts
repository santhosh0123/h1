import { AUTHOR_BIOS } from '../data/catalogSeed';
import {
  AppView,
  BookProduct,
  getAuthorPath,
  getBookSlug,
  slugifyAuthorName,
} from '../types/store';
import { sanitizeImageUrl } from './urlSanitizer';
import { stripMarkdownSyntax } from '../components/MarkdownRenderer';

export const SEO_TITLE_MAX_LENGTH = 50;

const SITE_NAME = 'h1 Publishing';
const DEFAULT_TITLE = 'h1 Publishing — Independent Literary Publishing House';
const DEFAULT_DESCRIPTION =
  'Independent literary publishing house at h1publishing.com presenting architectural monographs, botanical field editions, critical essays, and coastal fiction.';
const DEFAULT_SOCIAL_IMAGE_PATH = '/src/assets/images/promo_autumn_press_1796549210498.jpg';

export function trimSeoTitle(
  rawTitle: string,
  maxLength: number = SEO_TITLE_MAX_LENGTH
): string {
  const cleaned = (rawTitle || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  if (cleaned.length <= maxLength) return cleaned;
  if (maxLength <= 1) return cleaned.slice(0, maxLength);

  const sliceLimit = maxLength - 1;
  const candidate = cleaned.slice(0, sliceLimit);
  const lastSpace = candidate.lastIndexOf(' ');
  const trimmed =
    lastSpace >= Math.floor(sliceLimit * 0.55)
      ? candidate.slice(0, lastSpace).trimEnd()
      : candidate.trimEnd();
  return `${trimmed}…`;
}

function readConfiguredOrigin(): string {
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> })
      .env;
    const fromVite = metaEnv?.VITE_CANONICAL_ORIGIN;
    const fromNode =
      typeof process !== 'undefined' && process.env
        ? process.env.VITE_CANONICAL_ORIGIN || process.env.APP_URL
        : undefined;
    const configured = (fromVite || fromNode || '').trim().replace(/\/+$/, '');
    if (configured && /^https?:\/\//i.test(configured)) {
      return new URL(configured).origin;
    }
  } catch {
    // Fallback to runtime origin
  }
  return '';
}

function getSiteOrigin(explicitOrigin?: string): string {
  const configured = readConfiguredOrigin();
  if (configured) return configured;

  if (explicitOrigin && /^https?:\/\//i.test(explicitOrigin)) {
    try {
      return new URL(explicitOrigin).origin;
    } catch {
      // Fallback below
    }
  }

  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return '';
}

function toAbsoluteUrl(urlOrPath?: string, explicitOrigin?: string): string {
  const origin = getSiteOrigin(explicitOrigin);
  const safeUrl = sanitizeImageUrl(urlOrPath);
  if (!safeUrl || safeUrl.startsWith('plate://')) {
    return `${origin}${DEFAULT_SOCIAL_IMAGE_PATH}`;
  }
  if (/^https?:\/\//i.test(safeUrl)) {
    return safeUrl;
  }
  if (safeUrl.startsWith('/')) {
    return `${origin}${safeUrl}`;
  }
  return `${origin}${DEFAULT_SOCIAL_IMAGE_PATH}`;
}

function normalizeDescription(text?: string, fallback: string = DEFAULT_DESCRIPTION): string {
  const cleaned = stripMarkdownSyntax(text || '');
  return cleaned || fallback;
}

export interface SeoParams {
  view: AppView;
  selectedBook: BookProduct | null;
  selectedAuthorSlug: string | null;
  books: BookProduct[];
  /** False while the catalog is still loading or unavailable, so "missing" pages are not final. */
  catalogReady?: boolean;
  pathname?: string;
  origin?: string;
}

export interface ComputedSeo {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: 'website' | 'book';
  ogSiteName: string;
  ogUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  bookAuthor?: string;
  bookIsbn?: string;
  bookReleaseDate?: string;
  noIndex?: boolean;
  jsonLd: Record<string, unknown>;
}

export function buildRouteSeo({
  view,
  selectedBook,
  selectedAuthorSlug,
  books,
  catalogReady = true,
  pathname,
  origin,
}: SeoParams): ComputedSeo {
  const siteOrigin = getSiteOrigin(origin);
  const rawPathname =
    pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  const pathOnly = rawPathname.split(/[?#]/)[0] || '/';
  const normalizedPath = pathOnly.replace(/\/+$/, '') || '/';
  const matchedAuthorBook = selectedAuthorSlug
    ? books.find(
        (b) =>
          slugifyAuthorName(b.author?.trim() || 'h1 Editorial') ===
          selectedAuthorSlug.toLowerCase()
      )
    : undefined;

  // Pages reachable at several addresses all point search engines at one of them
  let canonicalPath = normalizedPath === '/index.html' ? '/' : normalizedPath;
  if (view === 'product' && selectedBook) {
    canonicalPath = `/books/${encodeURIComponent(getBookSlug(selectedBook))}`;
  } else if (view === 'contact' || view === 'authors' || view === 'author') {
    canonicalPath = selectedAuthorSlug
      ? getAuthorPath(selectedAuthorSlug.toLowerCase())
      : '/contact';
  }
  const canonicalUrl = `${siteOrigin}${canonicalPath}`;

  if (view === 'product' && selectedBook) {
    const fullBookTitle = selectedBook.title.trim() || DEFAULT_TITLE;
    const seoBookTitle = trimSeoTitle(fullBookTitle, SEO_TITLE_MAX_LENGTH);
    const bookDescription = normalizeDescription(
      selectedBook.heroSubtitle?.trim() || selectedBook.description
    );
    const primaryCover =
      selectedBook.images.find((img) => Boolean(img) && !img.startsWith('plate://')) ||
      DEFAULT_SOCIAL_IMAGE_PATH;
    const imageUrl = toAbsoluteUrl(primaryCover, origin);
    // Only state a date the book record actually has
    const pubYear = selectedBook.publicationYear
      ? String(selectedBook.publicationYear)
      : undefined;
    const authorName = selectedBook.author?.trim() || 'h1 Editorial';
    const publisherName = selectedBook.publisher?.trim() || SITE_NAME;

    const jsonLd: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: fullBookTitle,
      description: bookDescription,
      url: canonicalUrl,
      image: imageUrl,
      genre: selectedBook.category,
      author: {
        '@type': 'Person',
        name: authorName,
      },
      publisher: {
        '@type': 'Organization',
        name: publisherName,
      },
    };

    if (pubYear) {
      jsonLd.datePublished = pubYear;
    }
    if (selectedBook.isbn?.trim()) {
      jsonLd.isbn = selectedBook.isbn.trim();
    }
    if (selectedBook.pages) {
      jsonLd.numberOfPages = selectedBook.pages;
    }
    if (selectedBook.format) {
      const lowerFmt = selectedBook.format.toLowerCase();
      if (
        lowerFmt.includes('hardcover') ||
        lowerFmt.includes('linen') ||
        lowerFmt.includes('buckram') ||
        lowerFmt.includes('cloth')
      ) {
        jsonLd.bookFormat = 'https://schema.org/Hardcover';
      } else if (lowerFmt.includes('paperback')) {
        jsonLd.bookFormat = 'https://schema.org/Paperback';
      }
    }

    return {
      title: seoBookTitle,
      description: bookDescription,
      canonicalUrl,
      ogType: 'book',
      ogSiteName: SITE_NAME,
      ogUrl: canonicalUrl,
      ogTitle: seoBookTitle,
      ogDescription: bookDescription,
      ogImage: imageUrl,
      bookAuthor: authorName,
      bookIsbn: selectedBook.isbn?.trim() || undefined,
      bookReleaseDate: pubYear,
      jsonLd,
    };
  }

  let pageTitle = DEFAULT_TITLE;
  let pageDescription = DEFAULT_DESCRIPTION;
  let noIndex = false;

  if (view === 'books') {
    pageTitle = 'Publications Archive — h1 Publishing';
    pageDescription =
      'Browse the complete alphabetical archive of architectural monographs, botanical field editions, critical essays, and fiction from h1 Publishing.';
  } else if ((view === 'author' || view === 'contact') && selectedAuthorSlug) {
    if (matchedAuthorBook) {
      const authorName = matchedAuthorBook.author?.trim() || 'h1 Editorial';
      const bioMeta = AUTHOR_BIOS[authorName];
      pageTitle = `${authorName} — Author Profile | h1 Publishing`;
      pageDescription = bioMeta
        ? normalizeDescription(bioMeta.bio)
        : `Explore published monographs and author profile for ${authorName} at h1 Publishing.`;
    } else {
      pageTitle = 'Author Not Found — h1 Publishing';
      pageDescription = 'Meet the authors published by h1 Publishing.';
      noIndex = catalogReady;
    }
  } else if (view === 'contact' || view === 'authors') {
    pageTitle = 'Contact & Authors — h1 Publishing';
    pageDescription =
      'Connect with h1 Publishing and meet the architects, botanists, essayists, and novelists behind our editions.';
  } else if (view === 'news') {
    pageTitle = 'Press News & Releases — h1 Publishing';
    pageDescription =
      'New book releases, archival printing dispatches, and publishing announcements from h1 Publishing.';
  } else if (view === 'about') {
    pageTitle = 'About h1 Publishing — Independent Literary Press';
    pageDescription =
      'Discover h1 Publishing, our Smyth-sewn archival binding standards, editorial contact details, and archival colophon.';
  } else if (view === 'terms') {
    pageTitle = 'Terms & Conditions — h1 Publishing';
    pageDescription =
      'Terms and conditions governing use of h1 Publishing digital editions, reader accounts, and editorial content.';
  } else if (view === 'privacy') {
    pageTitle = 'Privacy Policy — h1 Publishing';
    pageDescription =
      'How h1 Publishing collects, uses, and protects reader account, order, and digital edition information.';
  } else if (view === 'account') {
    pageTitle = 'Account — h1 Publishing';
    pageDescription = 'Sign in to manage your h1 Publishing reader profile.';
    noIndex = true;
  } else if (view === 'admin') {
    pageTitle = 'Editorial Admin — h1 Publishing';
    pageDescription =
      'Manage publications, home carousel selection, release news, and settings for h1 Publishing.';
    noIndex = true;
  } else if (view === 'product' && !selectedBook) {
    pageTitle = 'Publication Not Found — h1 Publishing';
    pageDescription = 'Explore our catalog of independent literary editions at h1 Publishing.';
    noIndex = catalogReady;
  } else if (view === 'not-found') {
    pageTitle = 'Page Not Found — h1 Publishing';
    pageDescription = 'Explore our catalog of independent literary editions at h1 Publishing.';
    noIndex = true;
  }

  const defaultImageUrl = toAbsoluteUrl(DEFAULT_SOCIAL_IMAGE_PATH, origin);

  return {
    title: pageTitle,
    description: pageDescription,
    canonicalUrl,
    ogType: 'website',
    ogSiteName: SITE_NAME,
    ogUrl: canonicalUrl,
    ogTitle: pageTitle,
    ogDescription: pageDescription,
    ogImage: defaultImageUrl,
    noIndex,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SITE_NAME,
      url: siteOrigin,
      description: DEFAULT_DESCRIPTION,
    },
  };
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function serializeSafeJsonForHtml(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function renderSeoHeadTags(seo: ComputedSeo): string {
  const tags: string[] = [
    `<title>${escapeHtmlText(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(seo.ogTitle)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(seo.ogDescription)}" />`,
    `<meta property="og:type" content="${escapeHtmlAttr(seo.ogType)}" />`,
    `<meta property="og:site_name" content="${escapeHtmlAttr(seo.ogSiteName)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(seo.ogUrl)}" />`,
    `<meta property="og:image" content="${escapeHtmlAttr(seo.ogImage)}" />`,
  ];

  if (seo.noIndex) {
    tags.push(`<meta name="robots" content="noindex" />`);
  }
  if (seo.bookAuthor) {
    tags.push(`<meta property="book:author" content="${escapeHtmlAttr(seo.bookAuthor)}" />`);
  }
  if (seo.bookIsbn) {
    tags.push(`<meta property="book:isbn" content="${escapeHtmlAttr(seo.bookIsbn)}" />`);
  }
  if (seo.bookReleaseDate) {
    tags.push(
      `<meta property="book:release_date" content="${escapeHtmlAttr(seo.bookReleaseDate)}" />`
    );
  }

  tags.push(
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(seo.ogTitle)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(seo.ogDescription)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(seo.ogImage)}" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(seo.canonicalUrl)}" />`,
    `<script id="h1-seo-jsonld" type="application/ld+json">${serializeSafeJsonForHtml(seo.jsonLd)}</script>`
  );

  return tags.join('\n    ');
}

function upsertMetaTag(
  attrName: 'name' | 'property',
  attrValue: string,
  content: string | undefined
) {
  if (typeof document === 'undefined') return;
  const selector = `meta[${attrName}="${attrValue}"]`;
  const existing = document.head.querySelector<HTMLMetaElement>(selector);

  if (!content) {
    if (existing) existing.remove();
    return;
  }

  if (existing) {
    existing.setAttribute('content', content);
    return;
  }

  const meta = document.createElement('meta');
  meta.setAttribute(attrName, attrValue);
  meta.setAttribute('content', content);
  document.head.appendChild(meta);
}

function upsertCanonicalLink(href: string) {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(data: Record<string, unknown>) {
  if (typeof document === 'undefined') return;
  const existingScripts = document.head.querySelectorAll(
    'script#h1-seo-jsonld, script[type="application/ld+json"]'
  );
  existingScripts.forEach((node) => node.remove());

  const script = document.createElement('script');
  script.id = 'h1-seo-jsonld';
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(data);
  document.head.appendChild(script);
}

export function applyRouteSeo(params: SeoParams): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const seo = buildRouteSeo(params);
  document.title = seo.title;

  upsertMetaTag('name', 'description', seo.description);
  upsertMetaTag('name', 'robots', seo.noIndex ? 'noindex' : undefined);
  upsertMetaTag('property', 'og:type', seo.ogType);
  upsertMetaTag('property', 'og:site_name', seo.ogSiteName);
  upsertMetaTag('property', 'og:url', seo.ogUrl);
  upsertMetaTag('property', 'og:title', seo.ogTitle);
  upsertMetaTag('property', 'og:description', seo.ogDescription);
  upsertMetaTag('property', 'og:image', seo.ogImage);

  upsertMetaTag('property', 'book:author', seo.bookAuthor);
  upsertMetaTag('property', 'book:isbn', seo.bookIsbn);
  upsertMetaTag('property', 'book:release_date', seo.bookReleaseDate);

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', seo.ogTitle);
  upsertMetaTag('name', 'twitter:description', seo.ogDescription);
  upsertMetaTag('name', 'twitter:image', seo.ogImage);

  upsertCanonicalLink(seo.canonicalUrl);
  upsertJsonLd(seo.jsonLd);
}
