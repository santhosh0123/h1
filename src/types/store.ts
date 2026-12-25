export interface ProductionSpecItem {
  title: string;
  detail: string;
}

export interface BuyLinkItem {
  label: string;
  url: string;
}

export const DEFAULT_PRODUCTION_SPECS: ProductionSpecItem[] = [
  {
    title: 'Smyth-Sewn Archival Binding',
    detail:
      'Thread-sewn signatures on acid-free 120gsm stock designed to open flat and endure decades.',
  },
  {
    title: 'Uncoated Munken Cotton Paper',
    detail:
      'Rich tactile paper stock calibrated for monochrome plates, architectural linework, and fine typography.',
  },
  {
    title: 'Official Press Colophon',
    detail:
      'First-printing numbered editions published by h1 Publishing with verifiable ISBN records.',
  },
  {
    title: 'Archival Permanence',
    detail:
      'Collected in architectural libraries, design studios, and botanical archives worldwide.',
  },
];

export type HeroStyleOption = 'editorial' | 'modal';
export type HeroScrimOption = 'light' | 'balanced' | 'deep';
export type BookHeroScrimOption = 'default' | HeroScrimOption;
export type HeroExploreActionOption = 'scroll' | 'modal';

export interface BookProduct {
  id: string;
  title: string;
  description: string;
  regularPrice: number;
  offerPrice: number;
  category: string;
  images: string[];
  isActive: boolean;
  author?: string;
  language?: string;
  isbn?: string;
  format?: string;
  pages?: number;
  publicationYear?: number;
  publisher?: string;
  amazonUrl?: string;
  secondaryUrl?: string;
  buyLinks?: BuyLinkItem[];
  showProductionSpecs?: boolean;
  productionSpecs?: ProductionSpecItem[];
  heroEyebrow?: string;
  heroTagline?: string;
  heroSubtitle?: string;
  heroScrim?: BookHeroScrimOption;
  heroBackgroundImage?: string;
  heroPageImage?: string;
  heroCoverImage?: string;
  slug?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type HomeNewsletterPositionOption = 'top' | 'bottom';

export interface FooterNavLinkItem {
  label: string;
  target: string;
}

export interface FooterColumnItem {
  heading: string;
  body: string;
}

export const DEFAULT_FOOTER_NAV_LINKS: FooterNavLinkItem[] = [
  { label: 'Home', target: 'home' },
  { label: 'Books', target: 'books' },
  { label: 'Authors', target: 'authors' },
  { label: 'News', target: 'news' },
  { label: 'About Us', target: 'about' },
  { label: 'Contact', target: 'contact' },
  { label: 'Terms & Conditions', target: 'terms' },
];

export const DEFAULT_FOOTER_COLUMNS: FooterColumnItem[] = [
  {
    heading: 'Bookmaking & Paper',
    body: 'Smyth-sewn linen bindings on uncoated 120gsm Munken archival cotton stock built to lay flat.',
  },
  {
    heading: 'Editorial Desks',
    body: 'London · Zurich · Tokyo — Quarterly monographs, botanical field notes, and quiet letters.',
  },
  {
    heading: 'Colophon & Archive',
    body: 'Typeset in Fraunces & Plus Jakarta Sans with verifiable ISBN-13 library records on every edition.',
  },
];

export interface StorefrontSettings {
  directBagEnabled: boolean;
  amazonEnabled: boolean;
  amazonLabel: string;
  amazonUrlTemplate: string;
  secondaryEnabled: boolean;
  secondaryLabel: string;
  secondaryUrlTemplate: string;
  contactEmail: string;
  instagramEnabled: boolean;
  instagramUrl: string;
  twitterEnabled: boolean;
  twitterUrl: string;
  youtubeEnabled: boolean;
  youtubeUrl: string;
  facebookEnabled: boolean;
  facebookUrl: string;
  linkedinEnabled: boolean;
  linkedinUrl: string;
  threadsEnabled: boolean;
  threadsUrl: string;
  tiktokEnabled: boolean;
  tiktokUrl: string;
  pinterestEnabled: boolean;
  pinterestUrl: string;
  mastodonEnabled: boolean;
  mastodonUrl: string;
  heroStyle: HeroStyleOption;
  heroScrim: HeroScrimOption;
  heroExploreLabel: string;
  heroExploreAction: HeroExploreActionOption;
  heroShowAuthorBtn: boolean;
  heroAuthorBtnLabel: string;
  heroShowMoreBtn: boolean;
  heroMoreBtnLabel: string;
  heroShowMeta: boolean;
  heroShowDescription: boolean;
  carouselBookIds: string[];
  homeCategoryOrder: string[];
  homeNewsletterEnabled: boolean;
  homeNewsletterEyebrow: string;
  homeNewsletterTitle: string;
  homeNewsletterDescription: string;
  homeNewsletterCtaLabel: string;
  homeNewsletterNewsId: string;
  homeNewsletterPosition: HomeNewsletterPositionOption;
  footerBrandTitle: string;
  footerTagline: string;
  footerShowNav: boolean;
  footerNavLinks: FooterNavLinkItem[];
  footerShowColumns: boolean;
  footerColumns: FooterColumnItem[];
  footerShowSocial: boolean;
  footerCopyright: string;
  termsEnabled: boolean;
  termsRequiredForNewUsers: boolean;
  termsTitle: string;
  termsContent: string;
  termsVersion: number;
  termsUpdatedDate: string;
  updatedAt?: string;
}

export interface InitialStorefrontData {
  products: BookProduct[];
  hasCloudProducts: boolean;
  /** False when the catalog could not be read, as opposed to being genuinely empty. */
  productsLoaded: boolean;
  news: NewsPost[];
  hasCloudNews: boolean;
  /** False when news could not be read, as opposed to being genuinely empty. */
  newsLoaded: boolean;
  settings: StorefrontSettings;
  settingsLoaded: boolean;
  ssrYear: number;
}

export interface CartItem {
  product: BookProduct;
  quantity: number;
}

export interface CheckoutDetails {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  orderNotes: string;
}

export interface OrderLineItem {
  productId: string;
  title: string;
  quantity: number;
  unitPrice: number;
  image: string;
}

export interface OrderRecord {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  orderNotes?: string;
  items: OrderLineItem[];
  subtotal: number;
  status: 'confirmed' | 'dispatched' | 'delivered' | 'cancelled';
  userId: string;
  createdAt: string;
}

export interface PromoSlide {
  id: string;
  eyebrow: string;
  headline: string;
  subtitle: string;
  ctaLabel: string;
  targetCategory?: string;
  targetProductId?: string;
  image: string;
}

export interface UserAccount {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  shippingAddress?: string;
  city?: string;
  postalCode?: string;
  role: 'customer';
  termsAccepted?: boolean;
  termsAcceptedVersion?: number;
  termsAcceptedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminRecord {
  uid: string;
  email: string;
  role: 'admin';
  createdAt?: string;
}

export interface NewsPost {
  id: string;
  title: string;
  summary?: string;
  markdownContent: string;
  publishedDate: string;
  coverImage?: string;
  isPublished: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthorProfile {
  slug: string;
  name: string;
  discipline: string;
  location: string;
  bio: string;
  quote?: string;
  books: BookProduct[];
}

export const DEFAULT_CATEGORIES = [
  'Architecture & Design',
  'Botanical & Natural History',
  'Literary Essays',
  'Fiction & Chronicles',
] as const;

export const DEFAULT_LANGUAGES = [
  'English',
  'Malayalam',
  'Hindi',
  'Tamil',
  'Kannada',
  'Telugu',
  'Spanish',
  'French',
  'German',
  'Arabic',
] as const;

export function resolveBookLanguage(
  book: Pick<BookProduct, 'language' | 'title' | 'description'>
): string {
  const explicit = (book.language || '').trim();
  if (explicit) return explicit;

  const sample = `${book.title || ''} ${book.description || ''}`;
  if (/[\u0D00-\u0D7F]/.test(sample)) return 'Malayalam';
  if (/[\u0B80-\u0BFF]/.test(sample)) return 'Tamil';
  if (/[\u0C80-\u0CFF]/.test(sample)) return 'Kannada';
  if (/[\u0C00-\u0C7F]/.test(sample)) return 'Telugu';
  if (/[\u0900-\u097F]/.test(sample)) return 'Hindi';
  if (/[\u0600-\u06FF]/.test(sample)) return 'Arabic';
  if (/[\u3040-\u30FF]/.test(sample)) return 'Japanese';
  if (/[\uAC00-\uD7AF]/.test(sample)) return 'Korean';
  if (/[\u4E00-\u9FFF]/.test(sample)) return 'Chinese';
  return 'English';
}

export type AppView =
  | 'home'
  | 'books'
  | 'authors'
  | 'author'
  | 'contact'
  | 'news'
  | 'about'
  | 'terms'
  | 'privacy'
  | 'product'
  | 'account'
  | 'admin'
  | 'not-found';

export function sanitizeBookSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160);
}

export function extractAsciiBookSlug(title: string): string {
  return sanitizeBookSlug(title);
}

export function slugifyBookTitle(title: string): string {
  return extractAsciiBookSlug(title) || 'edition';
}

export function getBookSlug(book: Pick<BookProduct, 'id' | 'title' | 'slug'>): string {
  const custom = book.slug ? sanitizeBookSlug(book.slug) : '';
  if (custom) return custom;
  const fromTitle = extractAsciiBookSlug(book.title);
  if (fromTitle) return fromTitle;
  return sanitizeBookSlug(book.id) || book.id;
}

export function slugifyAuthorName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .trim()
    // Apostrophes, plus the invisible joiners used in Indic scripts
    .replace(/['’\u200B-\u200D\uFEFF]/g, '');

  const isLatinOnly = !/(?!\p{Script=Latin})\p{L}/u.test(cleaned);
  const slug = isLatinOnly
    ? cleaned
        .normalize('NFD')
        .replace(/\p{M}+/gu, '')
        .replace(/[^a-z0-9]+/g, '-')
    : // Keep non-Latin names readable and distinct instead of collapsing them together
      cleaned.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, '-');

  return slug.replace(/^-+|-+$/g, '') || 'author';
}

export function getAuthorPath(authorSlug: string): string {
  return `/contact/${encodeURIComponent(authorSlug)}`;
}

/** The book, other than `ignoreId`, whose page already lives at `/books/<slug>`. */
export function findBookUsingSlug(
  books: BookProduct[],
  slug: string,
  ignoreId?: string | null
): BookProduct | null {
  const target = slug.toLowerCase();
  if (!target) return null;
  return (
    books.find((b) => b.id !== ignoreId && getBookSlug(b).toLowerCase() === target) ?? null
  );
}
