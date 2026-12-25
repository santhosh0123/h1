import { BookProduct, BuyLinkItem, StorefrontSettings } from '../types/store';
import { sanitizeExternalHttpUrl } from './urlSanitizer';

export function sanitizeRetailerUrl(raw?: string): string {
  return sanitizeExternalHttpUrl(raw, 600);
}

export function resolveBookBuyLinks(
  book: BookProduct,
  settings?: StorefrontSettings
): BuyLinkItem[] {
  const links: BuyLinkItem[] = [];
  const seenUrls = new Set<string>();

  const pushUnique = (label: string, rawUrl?: string) => {
    const cleanUrl = sanitizeRetailerUrl(rawUrl);
    if (!cleanUrl || seenUrls.has(cleanUrl)) return;
    seenUrls.add(cleanUrl);
    links.push({
      label: label.trim() || 'Buy Book',
      url: cleanUrl,
    });
  };

  // 1. Explicit primary retailer URL given on the book (e.g. Amazon)
  const primaryLabel = settings?.amazonLabel?.trim() || 'Buy on Amazon';
  if (settings?.amazonEnabled !== false && book.amazonUrl?.trim()) {
    pushUnique(primaryLabel, book.amazonUrl);
  }

  // 2. Explicit secondary retailer URL given on the book (e.g. Bookshop.org)
  const secondaryLabel = settings?.secondaryLabel?.trim() || 'Buy on Bookshop.org';
  if (settings?.secondaryEnabled !== false && book.secondaryUrl?.trim()) {
    pushUnique(secondaryLabel, book.secondaryUrl);
  }

  // 3. Custom per-book buyable links added in Admin
  if (Array.isArray(book.buyLinks)) {
    for (const item of book.buyLinks) {
      if (!item || !item.url) continue;
      pushUnique(item.label || 'Buy Book', item.url);
    }
  }

  return links;
}
