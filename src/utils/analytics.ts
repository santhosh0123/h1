import { AppView, BookProduct, getBookSlug } from '../types/store';

export const GTM_CONTAINER_ID = 'GTM-5FTGGN96';

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown> | IArguments>;
    gtag?: (...args: unknown[]) => void;
  }
}

export function isAdminAnalyticsPath(pathname?: string): boolean {
  if (!pathname) return false;
  const cleanPath = pathname.split(/[?#]/)[0].trim().toLowerCase();
  return cleanPath === '/admin' || cleanPath.startsWith('/admin/');
}

function hasGtmContainerScript(): boolean {
  if (typeof document === 'undefined') return false;
  const scripts = document.querySelectorAll('script[src]');
  for (let i = 0; i < scripts.length; i++) {
    const src = scripts[i].getAttribute('src') || '';
    if (src.includes(`id=${GTM_CONTAINER_ID}`)) {
      return true;
    }
  }
  return false;
}

export function ensureGtmInitialized(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (isAdminAnalyticsPath(window.location.pathname)) return;

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtagProxy(...args: unknown[]) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push(args as unknown as IArguments);
    };
    window.gtag('js', new Date());
  }

  if (!hasGtmContainerScript()) {
    window.dataLayer.push({
      'gtm.start': new Date().getTime(),
      event: 'gtm.js',
    });
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_CONTAINER_ID}`;
    const firstScript = document.getElementsByTagName('script')[0];
    if (firstScript && firstScript.parentNode) {
      firstScript.parentNode.insertBefore(script, firstScript);
    } else {
      document.head.appendChild(script);
    }
  }
}

export interface TrackPageViewParams {
  path: string;
  title: string;
  view: AppView;
  book?: BookProduct | null;
  authorSlug?: string | null;
}

export function trackPageView({
  path,
  title,
  view,
  book,
  authorSlug,
}: TrackPageViewParams): void {
  if (typeof window === 'undefined') return;
  if (view === 'admin' || isAdminAnalyticsPath(path) || isAdminAnalyticsPath(window.location.pathname)) {
    return;
  }

  ensureGtmInitialized();
  window.dataLayer = window.dataLayer || [];

  const payload: Record<string, unknown> = {
    event: 'page_view',
    page_path: path,
    page_location: window.location.href,
    page_title: title,
    page_type: view,
  };

  if (book) {
    payload.book_id = book.id;
    payload.book_slug = getBookSlug(book);
    payload.book_title = book.title;
    payload.book_category = book.category;
  }

  if (authorSlug) {
    payload.author_slug = authorSlug;
  }

  window.dataLayer.push(payload);
}

export interface TrackBookSelectParams {
  book: BookProduct;
  currentView: AppView;
  sourceSurface?: string;
  onComplete?: () => void;
}

export function trackBookSelect({
  book,
  currentView,
  sourceSurface,
  onComplete,
}: TrackBookSelectParams): void {
  if (typeof window === 'undefined') {
    onComplete?.();
    return;
  }

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    onComplete?.();
  };

  if (currentView === 'admin' || isAdminAnalyticsPath(window.location.pathname)) {
    finish();
    return;
  }

  ensureGtmInitialized();
  window.dataLayer = window.dataLayer || [];

  const timer = onComplete ? window.setTimeout(finish, 140) : undefined;
  window.dataLayer.push({
    event: 'select_book',
    item_id: book.id,
    item_name: book.title,
    item_category: book.category,
    author_name: book.author?.trim() || 'h1 Editorial',
    source_surface: sourceSurface || currentView,
    ...(onComplete
      ? {
          eventCallback: () => {
            if (timer !== undefined) window.clearTimeout(timer);
            finish();
          },
          eventTimeout: 120,
        }
      : {}),
  });
}
