import { AUTHOR_BIOS } from '../data/catalogSeed';
import { AppView, BookProduct, slugifyAuthorName } from '../types/store';

const SITE_NAME = 'h1 Publishing';
const DEFAULT_TITLE = 'h1 Publishing — Independent Literary Publishing House';
const DEFAULT_DESCRIPTION =
  'Independent literary publishing house at h1publishing.com presenting architectural monographs, botanical field editions, critical essays, and coastal fiction.';
const DEFAULT_SOCIAL_IMAGE_PATH = '/src/assets/images/promo_autumn_press_1796549210498.jpg';

function getSiteOrigin(): string {
  const configured = (import.meta.env.VITE_CANONICAL_ORIGIN || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return '';
}

function toAbsoluteUrl(urlOrPath?: string): string {
  const origin = getSiteOrigin();
  if (!urlOrPath || urlOrPath.startsWith('plate://')) {
    return `${origin}${DEFAULT_SOCIAL_IMAGE_PATH}`;
  }
  if (/^https?:\/\//i.test(urlOrPath)) {
    return urlOrPath;
  }
  if (urlOrPath.startsWith('/')) {
    return `${origin}${urlOrPath}`;
  }
  return `${origin}/${urlOrPath}`;
}

function normalizeDescription(text?: string, fallback: string = DEFAULT_DESCRIPTION): string {
  const cleaned = (text || '').replace(/\s+/g, ' ').trim();
  return cleaned || fallback;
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
  let script = document.getElementById('h1-seo-jsonld') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'h1-seo-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export interface SeoParams {
  view: AppView;
  selectedBook: BookProduct | null;
  selectedAuthorSlug: string | null;
  books: BookProduct[];
}

export function applyRouteSeo({
  view,
  selectedBook,
  selectedAuthorSlug,
  books,
}: SeoParams): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const siteOrigin = getSiteOrigin();
  const normalizedPath = window.location.pathname.replace(/\/+$/, '') || '/';
  const canonicalPath = normalizedPath === '/index.html' ? '/' : normalizedPath;
  const canonicalUrl = `${siteOrigin}${canonicalPath}`;

  if (view === 'product' && selectedBook) {
    const bookTitle = selectedBook.title.trim() || DEFAULT_TITLE;
    const bookDescription = normalizeDescription(selectedBook.description);
    const primaryCover =
      selectedBook.images.find((img) => Boolean(img) && !img.startsWith('plate://')) ||
      DEFAULT_SOCIAL_IMAGE_PATH;
    const imageUrl = toAbsoluteUrl(primaryCover);
    const pubYear = selectedBook.publicationYear || 2026;
    const authorName = selectedBook.author?.trim() || 'h1 Editorial';
    const publisherName = selectedBook.publisher?.trim() || SITE_NAME;

    document.title = bookTitle;

    upsertMetaTag('name', 'description', bookDescription);
    upsertMetaTag('property', 'og:type', 'book');
    upsertMetaTag('property', 'og:site_name', SITE_NAME);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('property', 'og:title', bookTitle);
    upsertMetaTag('property', 'og:description', bookDescription);
    upsertMetaTag('property', 'og:image', imageUrl);

    upsertMetaTag('property', 'book:author', authorName);
    upsertMetaTag('property', 'book:isbn', selectedBook.isbn?.trim() || undefined);
    upsertMetaTag('property', 'book:release_date', String(pubYear));

    upsertMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertMetaTag('name', 'twitter:title', bookTitle);
    upsertMetaTag('name', 'twitter:description', bookDescription);
    upsertMetaTag('name', 'twitter:image', imageUrl);

    upsertCanonicalLink(canonicalUrl);

    const jsonLd: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: bookTitle,
      description: bookDescription,
      url: canonicalUrl,
      image: imageUrl,
      genre: selectedBook.category,
      datePublished: String(pubYear),
      author: {
        '@type': 'Person',
        name: authorName,
      },
      publisher: {
        '@type': 'Organization',
        name: publisherName,
      },
    };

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

    upsertJsonLd(jsonLd);
    return;
  }

  // Clear book-specific OpenGraph tags when navigating away from book pages
  upsertMetaTag('property', 'book:author', undefined);
  upsertMetaTag('property', 'book:isbn', undefined);
  upsertMetaTag('property', 'book:release_date', undefined);

  let pageTitle = DEFAULT_TITLE;
  let pageDescription = DEFAULT_DESCRIPTION;

  if (view === 'books') {
    pageTitle = 'Publications Archive — h1 Publishing';
    pageDescription =
      'Browse the complete alphabetical archive of architectural monographs, botanical field editions, critical essays, and fiction from h1 Publishing.';
  } else if ((view === 'author' || view === 'contact') && selectedAuthorSlug) {
    const matchedBook = books.find(
      (b) => slugifyAuthorName(b.author?.trim() || 'h1 Editorial') === selectedAuthorSlug
    );
    const authorName = matchedBook?.author?.trim() || 'h1 Editorial';
    const bioMeta = AUTHOR_BIOS[authorName];
    pageTitle = `${authorName} — Author Profile | h1 Publishing`;
    pageDescription = bioMeta
      ? normalizeDescription(bioMeta.bio)
      : `Explore published monographs and author profile for ${authorName} at h1 Publishing.`;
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
  } else if (view === 'account') {
    pageTitle = 'Account — h1 Publishing';
    pageDescription = 'Sign in to manage your h1 Publishing reader profile.';
  } else if (view === 'admin') {
    pageTitle = 'Editorial Admin — h1 Publishing';
    pageDescription = 'Manage publications, home carousel selection, release news, and settings for h1 Publishing.';
  }

  const defaultImageUrl = toAbsoluteUrl(DEFAULT_SOCIAL_IMAGE_PATH);

  document.title = pageTitle;
  upsertMetaTag('name', 'description', pageDescription);
  upsertMetaTag('property', 'og:type', 'website');
  upsertMetaTag('property', 'og:site_name', SITE_NAME);
  upsertMetaTag('property', 'og:url', canonicalUrl);
  upsertMetaTag('property', 'og:title', pageTitle);
  upsertMetaTag('property', 'og:description', pageDescription);
  upsertMetaTag('property', 'og:image', defaultImageUrl);

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', pageTitle);
  upsertMetaTag('name', 'twitter:description', pageDescription);
  upsertMetaTag('name', 'twitter:image', defaultImageUrl);

  upsertCanonicalLink(canonicalUrl);

  upsertJsonLd({
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: siteOrigin,
    description: DEFAULT_DESCRIPTION,
  });
}
