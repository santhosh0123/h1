import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isBootstrappedAdminEmail,
  OperationType,
} from '../lib/firebase';
import {
  AdminRecord,
  BookHeroScrimOption,
  BookProduct,
  BuyLinkItem,
  CheckoutDetails,
  HeroExploreActionOption,
  HeroScrimOption,
  HeroStyleOption,
  HomeNewsletterPositionOption,
  NewsPost,
  OrderLineItem,
  OrderRecord,
  ProductionSpecItem,
  sanitizeBookSlug,
  StorefrontSettings,
  UserAccount,
} from '../types/store';

export const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = {
  directBagEnabled: false,
  amazonEnabled: true,
  amazonLabel: 'Buy on Amazon',
  amazonUrlTemplate: '',
  secondaryEnabled: true,
  secondaryLabel: 'Buy on Bookshop.org',
  secondaryUrlTemplate: '',
  contactEmail: 'press@h1publishing.com',
  instagramEnabled: true,
  instagramUrl: 'https://instagram.com/h1publishing',
  twitterEnabled: true,
  twitterUrl: 'https://x.com/h1publishing',
  youtubeEnabled: true,
  youtubeUrl: 'https://youtube.com/@h1publishing',
  facebookEnabled: false,
  facebookUrl: '',
  linkedinEnabled: false,
  linkedinUrl: '',
  threadsEnabled: false,
  threadsUrl: '',
  tiktokEnabled: false,
  tiktokUrl: '',
  pinterestEnabled: false,
  pinterestUrl: '',
  mastodonEnabled: false,
  mastodonUrl: '',
  heroStyle: 'editorial',
  heroScrim: 'balanced',
  heroExploreLabel: 'Explore the Book',
  heroExploreAction: 'scroll',
  heroShowAuthorBtn: true,
  heroAuthorBtnLabel: 'Meet the Author',
  heroShowMoreBtn: true,
  heroMoreBtnLabel: 'Buy Book',
  heroShowMeta: true,
  heroShowDescription: true,
  carouselBookIds: [],
  homeCategoryOrder: [],
  homeNewsletterEnabled: true,
  homeNewsletterEyebrow: 'Press Dispatch',
  homeNewsletterTitle: '',
  homeNewsletterDescription: '',
  homeNewsletterCtaLabel: 'Read Dispatch',
  homeNewsletterNewsId: '',
  homeNewsletterPosition: 'top',
};

function toIsoString(val: unknown): string | undefined {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return undefined;
}

function mapProductionSpecs(raw: unknown): ProductionSpecItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter((entry): entry is Record<string, unknown> => typeof entry === 'object' && entry !== null)
    .slice(0, 6)
    .map((entry) => ({
      title: String(entry.title ?? '').trim().slice(0, 120),
      detail: String(entry.detail ?? '').trim().slice(0, 400),
    }))
    .filter((entry) => entry.title.length > 0 || entry.detail.length > 0);
}

function mapBuyLinks(raw: unknown): BuyLinkItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter((entry): entry is Record<string, unknown> => typeof entry === 'object' && entry !== null)
    .slice(0, 6)
    .map((entry) => ({
      label: String(entry.label ?? '').trim().slice(0, 80),
      url: String(entry.url ?? '').trim().slice(0, 600),
    }))
    .filter((entry) => entry.label.length > 0 && entry.url.length > 0);
}

function mapBookHeroScrim(raw: unknown): BookHeroScrimOption | undefined {
  if (raw === 'default' || raw === 'light' || raw === 'balanced' || raw === 'deep') {
    return raw;
  }
  return undefined;
}

function mapProductDoc(id: string, data: Record<string, unknown>): BookProduct {
  return {
    id,
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    regularPrice: Number(data.regularPrice ?? 0),
    offerPrice: Number(data.offerPrice ?? 0),
    category: String(data.category ?? 'Uncategorized'),
    images: Array.isArray(data.images) ? data.images.map(String) : [],
    isActive: Boolean(data.isActive),
    author: typeof data.author === 'string' ? data.author : undefined,
    isbn: typeof data.isbn === 'string' ? data.isbn : undefined,
    format: typeof data.format === 'string' ? data.format : undefined,
    pages: typeof data.pages === 'number' ? data.pages : undefined,
    publicationYear:
      typeof data.publicationYear === 'number' ? data.publicationYear : undefined,
    publisher: typeof data.publisher === 'string' ? data.publisher : undefined,
    amazonUrl: typeof data.amazonUrl === 'string' ? data.amazonUrl : undefined,
    secondaryUrl: typeof data.secondaryUrl === 'string' ? data.secondaryUrl : undefined,
    buyLinks: mapBuyLinks(data.buyLinks),
    showProductionSpecs:
      typeof data.showProductionSpecs === 'boolean' ? data.showProductionSpecs : undefined,
    productionSpecs: mapProductionSpecs(data.productionSpecs),
    heroEyebrow: typeof data.heroEyebrow === 'string' ? data.heroEyebrow : undefined,
    heroTagline: typeof data.heroTagline === 'string' ? data.heroTagline : undefined,
    heroSubtitle: typeof data.heroSubtitle === 'string' ? data.heroSubtitle : undefined,
    heroScrim: mapBookHeroScrim(data.heroScrim),
    heroBackgroundImage:
      typeof data.heroBackgroundImage === 'string' && data.heroBackgroundImage.trim()
        ? data.heroBackgroundImage.trim()
        : undefined,
    heroPageImage:
      typeof data.heroPageImage === 'string' && data.heroPageImage.trim()
        ? data.heroPageImage.trim()
        : undefined,
    heroCoverImage:
      typeof data.heroCoverImage === 'string' && data.heroCoverImage.trim()
        ? data.heroCoverImage.trim()
        : undefined,
    slug: typeof data.slug === 'string' && data.slug.trim() ? data.slug.trim() : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapUserDoc(uid: string, data: Record<string, unknown>): UserAccount {
  return {
    uid,
    fullName: String(data.fullName ?? ''),
    email: String(data.email ?? ''),
    phone: typeof data.phone === 'string' ? data.phone : undefined,
    shippingAddress: typeof data.shippingAddress === 'string' ? data.shippingAddress : undefined,
    city: typeof data.city === 'string' ? data.city : undefined,
    postalCode: typeof data.postalCode === 'string' ? data.postalCode : undefined,
    role: 'customer',
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function syncUserAccountFromGoogle(user: User): Promise<UserAccount | null> {
  if (!user.uid || !user.email || !user.emailVerified) return null;

  const path = `users/${user.uid}`;
  const docRef = doc(db, 'users', user.uid);
  const extractedName = (
    user.displayName?.trim() ||
    user.email.split('@')[0] ||
    'Reader'
  ).slice(0, 120);
  const extractedEmail = user.email.trim().slice(0, 160);

  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      await setDoc(docRef, {
        uid: user.uid,
        fullName: extractedName,
        email: extractedEmail,
        role: 'customer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        uid: user.uid,
        fullName: extractedName,
        email: extractedEmail,
        role: 'customer',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    const existingAccount = mapUserDoc(user.uid, snap.data() as Record<string, unknown>);
    if (!existingAccount.fullName && extractedName) {
      await updateDoc(docRef, {
        fullName: extractedName,
        updatedAt: serverTimestamp(),
      });
      return { ...existingAccount, fullName: extractedName };
    }
    return existingAccount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserAccountDetails(
  uid: string,
  details: {
    fullName: string;
    phone?: string;
    shippingAddress?: string;
    city?: string;
    postalCode?: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    fullName: details.fullName.trim().slice(0, 120),
    updatedAt: serverTimestamp(),
  };
  if (details.phone !== undefined) payload.phone = details.phone.trim().slice(0, 40);
  if (details.shippingAddress !== undefined) {
    payload.shippingAddress = details.shippingAddress.trim().slice(0, 300);
  }
  if (details.city !== undefined) payload.city = details.city.trim().slice(0, 100);
  if (details.postalCode !== undefined) {
    payload.postalCode = details.postalCode.trim().slice(0, 24);
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function checkIsAdmin(
  uid: string | undefined,
  email: string | null | undefined,
  emailVerified: boolean | undefined
): Promise<boolean> {
  if (!uid || !emailVerified) return false;
  if (isBootstrappedAdminEmail(email)) return true;
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllUsersAdmin(): Promise<UserAccount[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapUserDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllAdmins(): Promise<AdminRecord[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        uid: d.id,
        email: String(data.email ?? ''),
        role: 'admin',
        createdAt: toIsoString(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function assignAdminRole(uid: string, email: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await setDoc(doc(db, 'admins', uid), {
      email: email.trim().slice(0, 160),
      role: 'admin',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function revokeAdminRole(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchPublicProducts(): Promise<BookProduct[]> {
  const path = 'products';
  try {
    const q = query(
      collection(db, path),
      where('isActive', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllProductsAdmin(): Promise<BookProduct[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function sanitizeId(raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  const suffix = Math.random().toString(36).slice(2, 7);
  return clean ? `${clean}-${suffix}` : `book-${Date.now()}-${suffix}`;
}

export interface ProductInput {
  title: string;
  description: string;
  regularPrice: number;
  offerPrice: number;
  category: string;
  images: string[];
  isActive: boolean;
  author?: string;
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
}

function buildValidatedPayload(input: ProductInput) {
  const cleanTitle = input.title.trim().slice(0, 160);
  const cleanDescription = input.description.trim().slice(0, 3000);
  const cleanCategory = input.category.trim().slice(0, 80);

  if (!cleanTitle) {
    throw new Error('Book title is required.');
  }
  if (!cleanDescription) {
    throw new Error('Book description is required.');
  }
  if (!cleanCategory) {
    throw new Error('Book category is required.');
  }

  const regularPrice = Math.max(0.01, Math.min(100000, Number(input.regularPrice) || 0));
  const offerPrice = Math.max(0.01, Math.min(regularPrice, Number(input.offerPrice) || regularPrice));
  const images = input.images
    .map((url) => url.trim())
    .filter(Boolean)
    .slice(0, 10)
    .map((url, idx) => (idx === 0 ? url.slice(0, 2000) : url.slice(0, 2000)));

  if (images.length === 0) {
    throw new Error('At least one product image is required.');
  }

  const payload: Record<string, unknown> = {
    title: cleanTitle,
    description: cleanDescription,
    regularPrice: Number(regularPrice.toFixed(2)),
    offerPrice: Number(offerPrice.toFixed(2)),
    category: cleanCategory,
    images,
    isActive: Boolean(input.isActive),
  };

  if (input.author && input.author.trim()) {
    payload.author = input.author.trim().slice(0, 120);
  }
  if (input.isbn && input.isbn.trim()) {
    payload.isbn = input.isbn.trim().slice(0, 40);
  }
  if (input.format && input.format.trim()) {
    payload.format = input.format.trim().slice(0, 60);
  }
  if (input.pages !== undefined) {
    const parsedPages = Math.round(Number(input.pages));
    if (Number.isInteger(parsedPages) && parsedPages >= 1 && parsedPages <= 10000) {
      payload.pages = parsedPages;
    }
  }
  if (input.publicationYear !== undefined) {
    const parsedYear = Math.round(Number(input.publicationYear));
    if (Number.isInteger(parsedYear) && parsedYear >= 1800 && parsedYear <= 2100) {
      payload.publicationYear = parsedYear;
    }
  }
  if (input.publisher && input.publisher.trim()) {
    payload.publisher = input.publisher.trim().slice(0, 120);
  }
  if (input.amazonUrl && input.amazonUrl.trim()) {
    payload.amazonUrl = input.amazonUrl.trim().slice(0, 600);
  }
  if (input.secondaryUrl && input.secondaryUrl.trim()) {
    payload.secondaryUrl = input.secondaryUrl.trim().slice(0, 600);
  }
  if (input.buyLinks !== undefined) {
    payload.buyLinks = input.buyLinks
      .slice(0, 6)
      .map((item) => ({
        label: String(item.label ?? '').trim().slice(0, 80),
        url: String(item.url ?? '').trim().slice(0, 600),
      }))
      .filter((item) => item.label.length > 0 && item.url.length > 0);
  }
  if (input.showProductionSpecs !== undefined) {
    payload.showProductionSpecs = Boolean(input.showProductionSpecs);
  }
  if (input.productionSpecs !== undefined) {
    payload.productionSpecs = input.productionSpecs
      .slice(0, 6)
      .map((item) => ({
        title: String(item.title ?? '').trim().slice(0, 120),
        detail: String(item.detail ?? '').trim().slice(0, 400),
      }))
      .filter((item) => item.title.length > 0 || item.detail.length > 0);
  }
  if (input.heroEyebrow && input.heroEyebrow.trim()) {
    payload.heroEyebrow = input.heroEyebrow.trim().slice(0, 160);
  }
  if (input.heroTagline && input.heroTagline.trim()) {
    payload.heroTagline = input.heroTagline.trim().slice(0, 240);
  }
  if (input.heroSubtitle && input.heroSubtitle.trim()) {
    payload.heroSubtitle = input.heroSubtitle.trim().slice(0, 600);
  }
  if (
    input.heroScrim === 'default' ||
    input.heroScrim === 'light' ||
    input.heroScrim === 'balanced' ||
    input.heroScrim === 'deep'
  ) {
    payload.heroScrim = input.heroScrim;
  }
  if (input.heroBackgroundImage && input.heroBackgroundImage.trim()) {
    payload.heroBackgroundImage = input.heroBackgroundImage.trim().slice(0, 2000);
  }
  if (input.heroPageImage && input.heroPageImage.trim()) {
    payload.heroPageImage = input.heroPageImage.trim().slice(0, 2000);
  }
  if (input.heroCoverImage && input.heroCoverImage.trim()) {
    payload.heroCoverImage = input.heroCoverImage.trim().slice(0, 2000);
  }
  if (input.slug) {
    const cleanSlug = sanitizeBookSlug(input.slug);
    if (cleanSlug) {
      payload.slug = cleanSlug;
    }
  }

  return payload;
}

export async function createProduct(input: ProductInput): Promise<BookProduct> {
  const id = sanitizeId(input.slug || input.title);
  const path = `products/${id}`;
  const validated = buildValidatedPayload(input);
  const payload = {
    ...validated,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'products', id), payload);
    return {
      ...input,
      id,
      title: String(validated.title),
      description: String(validated.description),
      category: String(validated.category),
      regularPrice: Number(validated.regularPrice),
      offerPrice: Number(validated.offerPrice),
      images: validated.images as string[],
      slug: typeof validated.slug === 'string' ? validated.slug : undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(id: string, input: ProductInput): Promise<void> {
  const path = `products/${id}`;
  const docRef = doc(db, 'products', id);
  const validated = buildValidatedPayload(input);

  try {
    const existingSnap = await getDoc(docRef);
    if (!existingSnap.exists()) {
      await setDoc(docRef, {
        ...validated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const existingCreatedAt = existingSnap.data()?.createdAt ?? serverTimestamp();
    await setDoc(docRef, {
      ...validated,
      createdAt: existingCreatedAt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(id: string): Promise<void> {
  const path = `products/${id}`;
  try {
    await deleteDoc(doc(db, 'products', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function sanitizeSocialUrl(raw: string): string {
  const trimmed = raw.trim().slice(0, 600);
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`.slice(0, 600);
}

function parseHeroStyle(raw: unknown): HeroStyleOption {
  return raw === 'modal' ? 'modal' : 'editorial';
}

function parseHeroScrim(raw: unknown): HeroScrimOption {
  if (raw === 'light' || raw === 'deep') return raw;
  return 'balanced';
}

function parseHeroExploreAction(raw: unknown): HeroExploreActionOption {
  return raw === 'modal' ? 'modal' : 'scroll';
}

function parseHomeNewsletterPosition(raw: unknown): HomeNewsletterPositionOption {
  return raw === 'bottom' ? 'bottom' : 'top';
}

export async function fetchStorefrontSettings(): Promise<StorefrontSettings> {
  const path = 'settings/storefront';
  try {
    const snap = await getDoc(doc(db, 'settings', 'storefront'));
    if (!snap.exists()) {
      return DEFAULT_STOREFRONT_SETTINGS;
    }
    const data = snap.data() as Record<string, unknown>;
    return {
      directBagEnabled:
        typeof data.directBagEnabled === 'boolean'
          ? data.directBagEnabled
          : DEFAULT_STOREFRONT_SETTINGS.directBagEnabled,
      amazonEnabled:
        typeof data.amazonEnabled === 'boolean'
          ? data.amazonEnabled
          : DEFAULT_STOREFRONT_SETTINGS.amazonEnabled,
      amazonLabel:
        typeof data.amazonLabel === 'string' && data.amazonLabel.trim()
          ? data.amazonLabel
          : DEFAULT_STOREFRONT_SETTINGS.amazonLabel,
      amazonUrlTemplate:
        typeof data.amazonUrlTemplate === 'string'
          ? data.amazonUrlTemplate
          : DEFAULT_STOREFRONT_SETTINGS.amazonUrlTemplate,
      secondaryEnabled:
        typeof data.secondaryEnabled === 'boolean'
          ? data.secondaryEnabled
          : DEFAULT_STOREFRONT_SETTINGS.secondaryEnabled,
      secondaryLabel:
        typeof data.secondaryLabel === 'string' && data.secondaryLabel.trim()
          ? data.secondaryLabel
          : DEFAULT_STOREFRONT_SETTINGS.secondaryLabel,
      secondaryUrlTemplate:
        typeof data.secondaryUrlTemplate === 'string'
          ? data.secondaryUrlTemplate
          : DEFAULT_STOREFRONT_SETTINGS.secondaryUrlTemplate,
      contactEmail:
        typeof data.contactEmail === 'string'
          ? data.contactEmail
          : DEFAULT_STOREFRONT_SETTINGS.contactEmail,
      instagramEnabled:
        typeof data.instagramEnabled === 'boolean'
          ? data.instagramEnabled
          : DEFAULT_STOREFRONT_SETTINGS.instagramEnabled,
      instagramUrl:
        typeof data.instagramUrl === 'string'
          ? data.instagramUrl
          : DEFAULT_STOREFRONT_SETTINGS.instagramUrl,
      twitterEnabled:
        typeof data.twitterEnabled === 'boolean'
          ? data.twitterEnabled
          : DEFAULT_STOREFRONT_SETTINGS.twitterEnabled,
      twitterUrl:
        typeof data.twitterUrl === 'string'
          ? data.twitterUrl
          : DEFAULT_STOREFRONT_SETTINGS.twitterUrl,
      youtubeEnabled:
        typeof data.youtubeEnabled === 'boolean'
          ? data.youtubeEnabled
          : DEFAULT_STOREFRONT_SETTINGS.youtubeEnabled,
      youtubeUrl:
        typeof data.youtubeUrl === 'string'
          ? data.youtubeUrl
          : DEFAULT_STOREFRONT_SETTINGS.youtubeUrl,
      facebookEnabled:
        typeof data.facebookEnabled === 'boolean'
          ? data.facebookEnabled
          : DEFAULT_STOREFRONT_SETTINGS.facebookEnabled,
      facebookUrl:
        typeof data.facebookUrl === 'string'
          ? data.facebookUrl
          : DEFAULT_STOREFRONT_SETTINGS.facebookUrl,
      linkedinEnabled:
        typeof data.linkedinEnabled === 'boolean'
          ? data.linkedinEnabled
          : DEFAULT_STOREFRONT_SETTINGS.linkedinEnabled,
      linkedinUrl:
        typeof data.linkedinUrl === 'string'
          ? data.linkedinUrl
          : DEFAULT_STOREFRONT_SETTINGS.linkedinUrl,
      threadsEnabled:
        typeof data.threadsEnabled === 'boolean'
          ? data.threadsEnabled
          : DEFAULT_STOREFRONT_SETTINGS.threadsEnabled,
      threadsUrl:
        typeof data.threadsUrl === 'string'
          ? data.threadsUrl
          : DEFAULT_STOREFRONT_SETTINGS.threadsUrl,
      tiktokEnabled:
        typeof data.tiktokEnabled === 'boolean'
          ? data.tiktokEnabled
          : DEFAULT_STOREFRONT_SETTINGS.tiktokEnabled,
      tiktokUrl:
        typeof data.tiktokUrl === 'string'
          ? data.tiktokUrl
          : DEFAULT_STOREFRONT_SETTINGS.tiktokUrl,
      pinterestEnabled:
        typeof data.pinterestEnabled === 'boolean'
          ? data.pinterestEnabled
          : DEFAULT_STOREFRONT_SETTINGS.pinterestEnabled,
      pinterestUrl:
        typeof data.pinterestUrl === 'string'
          ? data.pinterestUrl
          : DEFAULT_STOREFRONT_SETTINGS.pinterestUrl,
      mastodonEnabled:
        typeof data.mastodonEnabled === 'boolean'
          ? data.mastodonEnabled
          : DEFAULT_STOREFRONT_SETTINGS.mastodonEnabled,
      mastodonUrl:
        typeof data.mastodonUrl === 'string'
          ? data.mastodonUrl
          : DEFAULT_STOREFRONT_SETTINGS.mastodonUrl,
      heroStyle: parseHeroStyle(data.heroStyle),
      heroScrim: parseHeroScrim(data.heroScrim),
      heroExploreLabel:
        typeof data.heroExploreLabel === 'string' && data.heroExploreLabel.trim()
          ? data.heroExploreLabel
          : DEFAULT_STOREFRONT_SETTINGS.heroExploreLabel,
      heroExploreAction: parseHeroExploreAction(data.heroExploreAction),
      heroShowAuthorBtn:
        typeof data.heroShowAuthorBtn === 'boolean'
          ? data.heroShowAuthorBtn
          : DEFAULT_STOREFRONT_SETTINGS.heroShowAuthorBtn,
      heroAuthorBtnLabel:
        typeof data.heroAuthorBtnLabel === 'string' && data.heroAuthorBtnLabel.trim()
          ? data.heroAuthorBtnLabel
          : DEFAULT_STOREFRONT_SETTINGS.heroAuthorBtnLabel,
      heroShowMoreBtn:
        typeof data.heroShowMoreBtn === 'boolean'
          ? data.heroShowMoreBtn
          : DEFAULT_STOREFRONT_SETTINGS.heroShowMoreBtn,
      heroMoreBtnLabel:
        typeof data.heroMoreBtnLabel === 'string' && data.heroMoreBtnLabel.trim()
          ? data.heroMoreBtnLabel
          : DEFAULT_STOREFRONT_SETTINGS.heroMoreBtnLabel,
      heroShowMeta:
        typeof data.heroShowMeta === 'boolean'
          ? data.heroShowMeta
          : DEFAULT_STOREFRONT_SETTINGS.heroShowMeta,
      heroShowDescription:
        typeof data.heroShowDescription === 'boolean'
          ? data.heroShowDescription
          : DEFAULT_STOREFRONT_SETTINGS.heroShowDescription,
      carouselBookIds: Array.isArray(data.carouselBookIds)
        ? data.carouselBookIds
            .map((id) => String(id ?? '').trim())
            .filter(Boolean)
            .slice(0, 10)
        : DEFAULT_STOREFRONT_SETTINGS.carouselBookIds,
      homeCategoryOrder: Array.isArray(data.homeCategoryOrder)
        ? Array.from(
            new Set(
              data.homeCategoryOrder
                .map((cat) => String(cat ?? '').trim().slice(0, 80))
                .filter(Boolean)
            )
          ).slice(0, 25)
        : DEFAULT_STOREFRONT_SETTINGS.homeCategoryOrder,
      homeNewsletterEnabled:
        typeof data.homeNewsletterEnabled === 'boolean'
          ? data.homeNewsletterEnabled
          : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterEnabled,
      homeNewsletterEyebrow:
        typeof data.homeNewsletterEyebrow === 'string'
          ? data.homeNewsletterEyebrow.slice(0, 80)
          : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterEyebrow,
      homeNewsletterTitle:
        typeof data.homeNewsletterTitle === 'string'
          ? data.homeNewsletterTitle.slice(0, 160)
          : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterTitle,
      homeNewsletterDescription:
        typeof data.homeNewsletterDescription === 'string'
          ? data.homeNewsletterDescription.slice(0, 400)
          : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterDescription,
      homeNewsletterCtaLabel:
        typeof data.homeNewsletterCtaLabel === 'string' && data.homeNewsletterCtaLabel.trim()
          ? data.homeNewsletterCtaLabel.slice(0, 60)
          : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterCtaLabel,
      homeNewsletterNewsId:
        typeof data.homeNewsletterNewsId === 'string'
          ? data.homeNewsletterNewsId.trim().slice(0, 128)
          : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterNewsId,
      homeNewsletterPosition: parseHomeNewsletterPosition(data.homeNewsletterPosition),
      updatedAt: toIsoString(data.updatedAt),
    };
  } catch {
    return DEFAULT_STOREFRONT_SETTINGS;
  }
}

export async function saveStorefrontSettings(
  input: Omit<StorefrontSettings, 'updatedAt'>
): Promise<StorefrontSettings> {
  const path = 'settings/storefront';
  const cleanCarouselIds = Array.isArray(input.carouselBookIds)
    ? Array.from(
        new Set(
          input.carouselBookIds
            .map((id) => id.trim().slice(0, 128))
            .filter(Boolean)
        )
      ).slice(0, 10)
    : [];

  const cleanCategoryOrder = Array.isArray(input.homeCategoryOrder)
    ? Array.from(
        new Set(
          input.homeCategoryOrder
            .map((cat) => String(cat ?? '').trim().slice(0, 80))
            .filter(Boolean)
        )
      ).slice(0, 25)
    : [];

  const payload = {
    directBagEnabled: Boolean(input.directBagEnabled),
    amazonEnabled: Boolean(input.amazonEnabled),
    amazonLabel: (input.amazonLabel.trim() || 'Buy on Amazon').slice(0, 80),
    amazonUrlTemplate: input.amazonUrlTemplate.trim().slice(0, 600),
    secondaryEnabled: Boolean(input.secondaryEnabled),
    secondaryLabel: (input.secondaryLabel.trim() || 'Buy Elsewhere').slice(0, 80),
    secondaryUrlTemplate: input.secondaryUrlTemplate.trim().slice(0, 600),
    contactEmail: input.contactEmail.trim().slice(0, 160),
    instagramEnabled: Boolean(input.instagramEnabled),
    instagramUrl: sanitizeSocialUrl(input.instagramUrl),
    twitterEnabled: Boolean(input.twitterEnabled),
    twitterUrl: sanitizeSocialUrl(input.twitterUrl),
    youtubeEnabled: Boolean(input.youtubeEnabled),
    youtubeUrl: sanitizeSocialUrl(input.youtubeUrl),
    facebookEnabled: Boolean(input.facebookEnabled),
    facebookUrl: sanitizeSocialUrl(input.facebookUrl),
    linkedinEnabled: Boolean(input.linkedinEnabled),
    linkedinUrl: sanitizeSocialUrl(input.linkedinUrl),
    threadsEnabled: Boolean(input.threadsEnabled),
    threadsUrl: sanitizeSocialUrl(input.threadsUrl),
    tiktokEnabled: Boolean(input.tiktokEnabled),
    tiktokUrl: sanitizeSocialUrl(input.tiktokUrl),
    pinterestEnabled: Boolean(input.pinterestEnabled),
    pinterestUrl: sanitizeSocialUrl(input.pinterestUrl),
    mastodonEnabled: Boolean(input.mastodonEnabled),
    mastodonUrl: sanitizeSocialUrl(input.mastodonUrl),
    heroStyle: parseHeroStyle(input.heroStyle),
    heroScrim: parseHeroScrim(input.heroScrim),
    heroExploreLabel: (input.heroExploreLabel.trim() || 'Explore the Book').slice(0, 60),
    heroExploreAction: parseHeroExploreAction(input.heroExploreAction),
    heroShowAuthorBtn: Boolean(input.heroShowAuthorBtn),
    heroAuthorBtnLabel: (input.heroAuthorBtnLabel.trim() || 'Meet the Author').slice(0, 60),
    heroShowMoreBtn: Boolean(input.heroShowMoreBtn),
    heroMoreBtnLabel: (input.heroMoreBtnLabel.trim() || 'Buy Book').slice(0, 60),
    heroShowMeta: Boolean(input.heroShowMeta),
    heroShowDescription: Boolean(input.heroShowDescription),
    carouselBookIds: cleanCarouselIds,
    homeCategoryOrder: cleanCategoryOrder,
    homeNewsletterEnabled: Boolean(input.homeNewsletterEnabled),
    homeNewsletterEyebrow: (input.homeNewsletterEyebrow ?? '').trim().slice(0, 80),
    homeNewsletterTitle: (input.homeNewsletterTitle ?? '').trim().slice(0, 160),
    homeNewsletterDescription: (input.homeNewsletterDescription ?? '').trim().slice(0, 400),
    homeNewsletterCtaLabel: (
      (input.homeNewsletterCtaLabel ?? '').trim() || 'Read Dispatch'
    ).slice(0, 60),
    homeNewsletterNewsId: (input.homeNewsletterNewsId ?? '').trim().slice(0, 128),
    homeNewsletterPosition: parseHomeNewsletterPosition(input.homeNewsletterPosition),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'settings', 'storefront'), payload);
    return {
      directBagEnabled: payload.directBagEnabled,
      amazonEnabled: payload.amazonEnabled,
      amazonLabel: payload.amazonLabel,
      amazonUrlTemplate: payload.amazonUrlTemplate,
      secondaryEnabled: payload.secondaryEnabled,
      secondaryLabel: payload.secondaryLabel,
      secondaryUrlTemplate: payload.secondaryUrlTemplate,
      contactEmail: payload.contactEmail,
      instagramEnabled: payload.instagramEnabled,
      instagramUrl: payload.instagramUrl,
      twitterEnabled: payload.twitterEnabled,
      twitterUrl: payload.twitterUrl,
      youtubeEnabled: payload.youtubeEnabled,
      youtubeUrl: payload.youtubeUrl,
      facebookEnabled: payload.facebookEnabled,
      facebookUrl: payload.facebookUrl,
      linkedinEnabled: payload.linkedinEnabled,
      linkedinUrl: payload.linkedinUrl,
      threadsEnabled: payload.threadsEnabled,
      threadsUrl: payload.threadsUrl,
      tiktokEnabled: payload.tiktokEnabled,
      tiktokUrl: payload.tiktokUrl,
      pinterestEnabled: payload.pinterestEnabled,
      pinterestUrl: payload.pinterestUrl,
      mastodonEnabled: payload.mastodonEnabled,
      mastodonUrl: payload.mastodonUrl,
      heroStyle: payload.heroStyle,
      heroScrim: payload.heroScrim,
      heroExploreLabel: payload.heroExploreLabel,
      heroExploreAction: payload.heroExploreAction,
      heroShowAuthorBtn: payload.heroShowAuthorBtn,
      heroAuthorBtnLabel: payload.heroAuthorBtnLabel,
      heroShowMoreBtn: payload.heroShowMoreBtn,
      heroMoreBtnLabel: payload.heroMoreBtnLabel,
      heroShowMeta: payload.heroShowMeta,
      heroShowDescription: payload.heroShowDescription,
      carouselBookIds: payload.carouselBookIds,
      homeCategoryOrder: payload.homeCategoryOrder,
      homeNewsletterEnabled: payload.homeNewsletterEnabled,
      homeNewsletterEyebrow: payload.homeNewsletterEyebrow,
      homeNewsletterTitle: payload.homeNewsletterTitle,
      homeNewsletterDescription: payload.homeNewsletterDescription,
      homeNewsletterCtaLabel: payload.homeNewsletterCtaLabel,
      homeNewsletterNewsId: payload.homeNewsletterNewsId,
      homeNewsletterPosition: payload.homeNewsletterPosition,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedStarterCatalogToFirestore(books: BookProduct[]): Promise<void> {
  const path = 'products';
  const batch = writeBatch(db);
  const limited = books.slice(0, 10);

  for (const book of limited) {
    const docRef = doc(db, path, book.id);
    const payload: Record<string, unknown> = {
      title: book.title.slice(0, 160),
      description: book.description.slice(0, 3000),
      regularPrice: book.regularPrice,
      offerPrice: Math.min(book.offerPrice, book.regularPrice),
      category: book.category.slice(0, 80),
      images: book.images.slice(0, 10),
      isActive: book.isActive,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (book.author) payload.author = book.author.slice(0, 120);
    if (book.isbn) payload.isbn = book.isbn.slice(0, 40);
    if (book.format) payload.format = book.format.slice(0, 60);
    if (book.pages) payload.pages = book.pages;
    if (book.publicationYear) payload.publicationYear = book.publicationYear;
    if (book.publisher) payload.publisher = book.publisher.slice(0, 120);
    if (book.amazonUrl) payload.amazonUrl = book.amazonUrl.slice(0, 600);
    if (book.secondaryUrl) payload.secondaryUrl = book.secondaryUrl.slice(0, 600);
    batch.set(docRef, payload);
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function mapNewsDoc(id: string, data: Record<string, unknown>): NewsPost {
  return {
    id,
    title: String(data.title ?? ''),
    summary: typeof data.summary === 'string' ? data.summary : undefined,
    markdownContent: String(data.markdownContent ?? ''),
    publishedDate: String(data.publishedDate ?? ''),
    coverImage: typeof data.coverImage === 'string' ? data.coverImage : undefined,
    isPublished: Boolean(data.isPublished),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export interface NewsPostInput {
  title: string;
  summary?: string;
  markdownContent: string;
  publishedDate: string;
  coverImage?: string;
  isPublished: boolean;
}

function buildNewsPayload(input: NewsPostInput) {
  const title = input.title.trim().slice(0, 160);
  const markdownContent = input.markdownContent.trim().slice(0, 15000);
  const publishedDate = (input.publishedDate.trim() || new Date().toISOString().slice(0, 10)).slice(0, 40);

  if (!title) throw new Error('News headline is required.');
  if (!markdownContent) throw new Error('Markdown release content is required.');

  const payload: Record<string, unknown> = {
    title,
    markdownContent,
    publishedDate,
    isPublished: Boolean(input.isPublished),
  };

  if (input.summary && input.summary.trim()) {
    payload.summary = input.summary.trim().slice(0, 400);
  }
  if (input.coverImage && input.coverImage.trim()) {
    payload.coverImage = input.coverImage.trim().slice(0, 2000);
  }

  return payload;
}

export async function fetchPublicNews(): Promise<NewsPost[]> {
  const path = 'news';
  try {
    const q = query(
      collection(db, path),
      where('isPublished', '==', true),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapNewsDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllNewsAdmin(): Promise<NewsPost[]> {
  const path = 'news';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapNewsDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createNewsPost(input: NewsPostInput): Promise<NewsPost> {
  const id = sanitizeId(input.title);
  const path = `news/${id}`;
  const validated = buildNewsPayload(input);

  try {
    await setDoc(doc(db, 'news', id), {
      ...validated,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      title: String(validated.title),
      summary: typeof validated.summary === 'string' ? validated.summary : undefined,
      markdownContent: String(validated.markdownContent),
      publishedDate: String(validated.publishedDate),
      coverImage: typeof validated.coverImage === 'string' ? validated.coverImage : undefined,
      isPublished: Boolean(validated.isPublished),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateNewsPost(id: string, input: NewsPostInput): Promise<void> {
  const path = `news/${id}`;
  const docRef = doc(db, 'news', id);
  const validated = buildNewsPayload(input);

  try {
    const existingSnap = await getDoc(docRef);
    if (!existingSnap.exists()) {
      await setDoc(docRef, {
        ...validated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const existingCreatedAt = existingSnap.data()?.createdAt ?? serverTimestamp();
    await setDoc(docRef, {
      ...validated,
      createdAt: existingCreatedAt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNewsPost(id: string): Promise<void> {
  const path = `news/${id}`;
  try {
    await deleteDoc(doc(db, 'news', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterNewsToFirestore(posts: NewsPost[]): Promise<void> {
  const path = 'news';
  const batch = writeBatch(db);
  for (const post of posts.slice(0, 10)) {
    const docRef = doc(db, path, post.id);
    const payload: Record<string, unknown> = {
      title: post.title.slice(0, 160),
      markdownContent: post.markdownContent.slice(0, 15000),
      publishedDate: post.publishedDate.slice(0, 40),
      isPublished: post.isPublished,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (post.summary) payload.summary = post.summary.slice(0, 400);
    if (post.coverImage) payload.coverImage = post.coverImage.slice(0, 2000);
    batch.set(docRef, payload);
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitOrderToFirestore(
  details: CheckoutDetails,
  items: OrderLineItem[],
  subtotal: number
): Promise<OrderRecord> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('AUTH_REQUIRED');
  }

  const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `orders/${orderId}`;
  const payload: Record<string, unknown> = {
    customerName: details.customerName.trim().slice(0, 120),
    customerEmail: details.customerEmail.trim().slice(0, 160),
    customerPhone: details.customerPhone.trim().slice(0, 40),
    shippingAddress: details.shippingAddress.trim().slice(0, 300),
    city: details.city.trim().slice(0, 100),
    postalCode: details.postalCode.trim().slice(0, 24),
    items: items.slice(0, 20),
    subtotal: Number(subtotal.toFixed(2)),
    status: 'confirmed',
    userId: user.uid,
    createdAt: serverTimestamp(),
  };

  if (details.orderNotes && details.orderNotes.trim()) {
    payload.orderNotes = details.orderNotes.trim().slice(0, 400);
  }

  try {
    await setDoc(doc(db, 'orders', orderId), payload);
    return {
      id: orderId,
      customerName: String(payload.customerName),
      customerEmail: String(payload.customerEmail),
      customerPhone: String(payload.customerPhone),
      shippingAddress: String(payload.shippingAddress),
      city: String(payload.city),
      postalCode: String(payload.postalCode),
      orderNotes: typeof payload.orderNotes === 'string' ? payload.orderNotes : undefined,
      items,
      subtotal: Number(payload.subtotal),
      status: 'confirmed',
      userId: user.uid,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function mapOrderDoc(id: string, data: Record<string, unknown>): OrderRecord {
  return {
    id,
    customerName: String(data.customerName ?? ''),
    customerEmail: String(data.customerEmail ?? ''),
    customerPhone: String(data.customerPhone ?? ''),
    shippingAddress: String(data.shippingAddress ?? ''),
    city: String(data.city ?? ''),
    postalCode: String(data.postalCode ?? ''),
    orderNotes: typeof data.orderNotes === 'string' ? data.orderNotes : undefined,
    items: Array.isArray(data.items) ? (data.items as OrderLineItem[]) : [],
    subtotal: Number(data.subtotal ?? 0),
    status: (data.status as OrderRecord['status']) ?? 'confirmed',
    userId: String(data.userId ?? ''),
    createdAt: toIsoString(data.createdAt) ?? new Date().toISOString(),
  };
}

export async function fetchMyOrders(uid: string): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOrdersAdmin(): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
