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
  DEFAULT_STOREFRONT_SETTINGS,
  DEFAULT_TERMS_CONTENT,
} from '../data/defaults';
import {
  coerceIsoTimestamp,
  mapNewsDoc,
  mapProductDoc,
  mapStorefrontSettingsData,
  parseHeroExploreAction,
  parseHeroScrim,
  parseHeroStyle,
  parseHomeNewsletterPosition,
  sanitizeFooterTarget,
} from '../data/mappers';
import {
  AdminRecord,
  BookHeroScrimOption,
  BookProduct,
  BuyLinkItem,
  CheckoutDetails,
  NewsPost,
  OrderLineItem,
  OrderRecord,
  ProductionSpecItem,
  sanitizeBookSlug,
  StorefrontSettings,
  UserAccount,
} from '../types/store';
import {
  sanitizeContactEmail,
  sanitizeExternalHttpUrl,
  sanitizeImageUrl,
} from '../utils/urlSanitizer';

export { DEFAULT_STOREFRONT_SETTINGS, DEFAULT_TERMS_CONTENT };

function toIsoString(val: unknown): string | undefined {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  return coerceIsoTimestamp(val);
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
    termsAccepted: typeof data.termsAccepted === 'boolean' ? data.termsAccepted : undefined,
    termsAcceptedVersion:
      typeof data.termsAcceptedVersion === 'number' ? data.termsAcceptedVersion : undefined,
    termsAcceptedAt: toIsoString(data.termsAcceptedAt),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function syncUserAccountFromGoogle(
  user: User,
  options?: { skipAutoCreateIfMissing?: boolean }
): Promise<UserAccount | null> {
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
      if (options?.skipAutoCreateIfMissing) {
        return null;
      }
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
    if (
      !existingAccount.fullName &&
      extractedName &&
      existingAccount.termsAccepted !== false
    ) {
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

export async function acceptUserTermsAndSyncProfile(
  user: User,
  termsVersion: number
): Promise<UserAccount> {
  if (!user.uid || !user.email || !user.emailVerified) {
    throw new Error('Verified Google sign-in is required to accept Terms & Conditions.');
  }

  const safeVersion = Math.max(1, Math.min(10000, Math.round(termsVersion) || 1));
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
        termsAccepted: true,
        termsAcceptedVersion: safeVersion,
        termsAcceptedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        uid: user.uid,
        fullName: extractedName,
        email: extractedEmail,
        role: 'customer',
        termsAccepted: true,
        termsAcceptedVersion: safeVersion,
        termsAcceptedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    const existingAccount = mapUserDoc(user.uid, snap.data() as Record<string, unknown>);
    const nextVersion = Math.max(
      safeVersion,
      existingAccount.termsAcceptedVersion ?? 1
    );
    const resolvedFullName = (existingAccount.fullName || extractedName).slice(0, 120);

    await updateDoc(docRef, {
      fullName: resolvedFullName,
      termsAccepted: true,
      termsAcceptedVersion: nextVersion,
      termsAcceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      ...existingAccount,
      fullName: resolvedFullName,
      termsAccepted: true,
      termsAcceptedVersion: nextVersion,
      termsAcceptedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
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
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => mapUserDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllAdmins(): Promise<AdminRecord[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(collection(db, path));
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
    const q = query(collection(db, path), where('isActive', '==', true));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapProductDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllProductsAdmin(): Promise<BookProduct[]> {
  const path = 'products';
  try {
    const snap = await getDocs(collection(db, path));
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
    .map((url) => sanitizeImageUrl(url, 2000))
    .filter(Boolean)
    .slice(0, 10);

  if (images.length === 0) {
    throw new Error('At least one valid cover or hero image URL is required.');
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
  if (input.language && input.language.trim()) {
    payload.language = input.language.trim().slice(0, 40);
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
  const cleanAmazonUrl = sanitizeExternalHttpUrl(input.amazonUrl, 600);
  if (cleanAmazonUrl) {
    payload.amazonUrl = cleanAmazonUrl;
  }
  const cleanSecondaryUrl = sanitizeExternalHttpUrl(input.secondaryUrl, 600);
  if (cleanSecondaryUrl) {
    payload.secondaryUrl = cleanSecondaryUrl;
  }
  if (input.buyLinks !== undefined) {
    payload.buyLinks = input.buyLinks
      .slice(0, 6)
      .map((item) => ({
        label: String(item.label ?? '').trim().slice(0, 80),
        url: sanitizeExternalHttpUrl(String(item.url ?? ''), 600),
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
    payload.heroSubtitle = input.heroSubtitle.trim().slice(0, 150);
  }
  if (
    input.heroScrim === 'default' ||
    input.heroScrim === 'light' ||
    input.heroScrim === 'balanced' ||
    input.heroScrim === 'deep'
  ) {
    payload.heroScrim = input.heroScrim;
  }
  const cleanHeroBg = sanitizeImageUrl(input.heroBackgroundImage, 2000);
  if (cleanHeroBg) {
    payload.heroBackgroundImage = cleanHeroBg;
  }
  const cleanHeroPage = sanitizeImageUrl(input.heroPageImage, 2000);
  if (cleanHeroPage) {
    payload.heroPageImage = cleanHeroPage;
  }
  const cleanHeroCover = sanitizeImageUrl(input.heroCoverImage, 2000);
  if (cleanHeroCover) {
    payload.heroCoverImage = cleanHeroCover;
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
  return sanitizeExternalHttpUrl(raw, 600);
}

/**
 * Returns the defaults only when no settings have been saved yet. Read failures throw, so that
 * defaults are never mistaken for the real settings and saved over them.
 */
export async function fetchStorefrontSettings(): Promise<StorefrontSettings> {
  const path = 'settings/storefront';
  try {
    const snap = await getDoc(doc(db, 'settings', 'storefront'));
    if (!snap.exists()) {
      return DEFAULT_STOREFRONT_SETTINGS;
    }
    return mapStorefrontSettingsData(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export interface StorefrontWriteDiagnostic {
  source: 'preflight' | 'auth' | 'firestore';
  operation: 'create' | 'update' | 'write';
  path: string;
  message: string;
  failingField?: string;
  authEmail?: string | null;
  emailVerified?: boolean;
  claimEmailVerified?: boolean | null;
  providerId?: string | null;
  tokenRefreshed?: boolean;
  isBootstrappedAdmin?: boolean;
  docExists?: boolean | null;
  databaseId?: string;
}

export class StorefrontSaveError extends Error {
  diagnostic: StorefrontWriteDiagnostic;

  constructor(message: string, diagnostic: StorefrontWriteDiagnostic) {
    super(message);
    this.name = 'StorefrontSaveError';
    this.diagnostic = diagnostic;
  }
}

const FOOTER_TARGET_RULES_RE =
  /^(home|books|authors|news|about|contact|terms|https?:\/\/.*|mailto:[^\s@<>]+@[^\s@<>]+\..*|\/|\/[^/].*)$/;
const SAFE_HTTP_URL_RE = /^https?:\/\/.*/;

const ALLOWED_STOREFRONT_KEYS = new Set<string>([
  'directBagEnabled', 'amazonEnabled', 'amazonLabel', 'amazonUrlTemplate',
  'secondaryEnabled', 'secondaryLabel', 'secondaryUrlTemplate',
  'contactEmail', 'instagramUrl', 'twitterUrl', 'youtubeUrl',
  'instagramEnabled', 'twitterEnabled', 'youtubeEnabled',
  'facebookEnabled', 'facebookUrl', 'linkedinEnabled', 'linkedinUrl',
  'threadsEnabled', 'threadsUrl', 'tiktokEnabled', 'tiktokUrl',
  'pinterestEnabled', 'pinterestUrl', 'mastodonEnabled', 'mastodonUrl',
  'heroStyle', 'heroScrim', 'heroExploreLabel', 'heroExploreAction',
  'heroShowAuthorBtn', 'heroAuthorBtnLabel', 'heroShowMoreBtn', 'heroMoreBtnLabel',
  'heroShowMeta', 'heroShowDescription',
  'carouselBookIds', 'homeCategoryOrder',
  'homeNewsletterEnabled', 'homeNewsletterEyebrow', 'homeNewsletterTitle',
  'homeNewsletterDescription', 'homeNewsletterCtaLabel', 'homeNewsletterNewsId', 'homeNewsletterPosition',
  'footerBrandTitle', 'footerTagline', 'footerShowNav', 'footerNavLinks',
  'footerShowColumns', 'footerColumns', 'footerShowSocial', 'footerCopyright',
  'termsEnabled', 'termsRequiredForNewUsers', 'termsTitle', 'termsContent',
  'termsVersion', 'termsUpdatedDate',
  'updatedAt',
]);

function normalizeHomeCategoryOrder(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .map((cat) => String(cat ?? '').trim().slice(0, 80))
        .filter(Boolean)
    )
  ).slice(0, 25);
}

function validateHomeCategoryOrderRule(order: string[]): { field: string; message: string } | null {
  if (!Array.isArray(order)) {
    return { field: 'homeCategoryOrder', message: 'Category order must be a list of category names.' };
  }
  if (order.length > 25) {
    return { field: 'homeCategoryOrder', message: 'Category order supports at most 25 categories.' };
  }
  for (let i = 0; i < order.length; i += 1) {
    const item = order[i];
    if (typeof item !== 'string' || item.length < 1 || item.length > 80) {
      return {
        field: `homeCategoryOrder[${i}]`,
        message: `Category label #${i + 1} must be between 1 and 80 characters.`,
      };
    }
  }
  return null;
}

function validateStorefrontPayloadAgainstRules(
  payload: Record<string, unknown>
): { field: string; message: string } | null {
  const keys = Object.keys(payload);
  for (const key of keys) {
    if (!ALLOWED_STOREFRONT_KEYS.has(key)) {
      return {
        field: key,
        message: `Unexpected field "${key}" is not allowed by Firestore security rules.`,
      };
    }
  }

  const requiredKeys = [
    'directBagEnabled',
    'amazonEnabled',
    'amazonLabel',
    'amazonUrlTemplate',
    'secondaryEnabled',
    'secondaryLabel',
    'secondaryUrlTemplate',
    'updatedAt',
  ];
  for (const req of requiredKeys) {
    if (!(req in payload)) {
      return { field: req, message: `Required field "${req}" is missing.` };
    }
  }

  if (typeof payload.amazonLabel !== 'string' || payload.amazonLabel.length < 1 || payload.amazonLabel.length > 80) {
    return { field: 'amazonLabel', message: 'Primary retailer label must be 1–80 characters.' };
  }
  if (typeof payload.secondaryLabel !== 'string' || payload.secondaryLabel.length < 1 || payload.secondaryLabel.length > 80) {
    return { field: 'secondaryLabel', message: 'Secondary retailer label must be 1–80 characters.' };
  }
  if (typeof payload.amazonUrlTemplate !== 'string' || payload.amazonUrlTemplate.length > 600) {
    return { field: 'amazonUrlTemplate', message: 'Primary retailer URL template must be 600 characters or fewer.' };
  }
  if (typeof payload.secondaryUrlTemplate !== 'string' || payload.secondaryUrlTemplate.length > 600) {
    return { field: 'secondaryUrlTemplate', message: 'Secondary retailer URL template must be 600 characters or fewer.' };
  }

  const socialUrlFields = [
    'instagramUrl', 'twitterUrl', 'youtubeUrl', 'facebookUrl', 'linkedinUrl',
    'threadsUrl', 'tiktokUrl', 'pinterestUrl', 'mastodonUrl',
  ];
  for (const field of socialUrlFields) {
    const val = payload[field];
    if (val !== undefined && val !== '') {
      if (typeof val !== 'string' || val.length > 600 || !SAFE_HTTP_URL_RE.test(val)) {
        return { field, message: `${field} must start with http:// or https:// and be 600 characters or fewer.` };
      }
    }
  }

  const orderErr = validateHomeCategoryOrderRule(payload.homeCategoryOrder as string[]);
  if (orderErr) return orderErr;

  if (Array.isArray(payload.carouselBookIds)) {
    if (payload.carouselBookIds.length > 10) {
      return { field: 'carouselBookIds', message: 'Hero carousel supports at most 10 books.' };
    }
    if (payload.carouselBookIds.length > 0) {
      const first = payload.carouselBookIds[0];
      if (typeof first !== 'string' || first.length < 1 || first.length > 128) {
        return { field: 'carouselBookIds[0]', message: 'First carousel book ID must be 1–128 characters.' };
      }
    }
  }

  if (Array.isArray(payload.footerNavLinks)) {
    if (payload.footerNavLinks.length > 10) {
      return { field: 'footerNavLinks', message: 'Footer navigation supports at most 10 links.' };
    }
    if (payload.footerNavLinks.length > 0) {
      const first = payload.footerNavLinks[0] as Record<string, unknown>;
      if (
        !first ||
        typeof first.label !== 'string' ||
        first.label.length < 1 ||
        first.label.length > 60
      ) {
        return { field: 'footerNavLinks[0].label', message: 'First footer link label must be 1–60 characters.' };
      }
      if (
        typeof first.target !== 'string' ||
        first.target.length < 1 ||
        first.target.length > 300 ||
        !FOOTER_TARGET_RULES_RE.test(first.target)
      ) {
        return {
          field: 'footerNavLinks[0].target',
          message: `Footer link target "${String(first.target ?? '')}" does not match allowed page keys, paths, mailto:, or http(s) URLs.`,
        };
      }
    }
  }

  if (Array.isArray(payload.footerColumns)) {
    if (payload.footerColumns.length > 4) {
      return { field: 'footerColumns', message: 'Footer supports at most 4 editorial columns.' };
    }
    if (payload.footerColumns.length > 0) {
      const first = payload.footerColumns[0] as Record<string, unknown>;
      if (
        !first ||
        typeof first.heading !== 'string' ||
        first.heading.length > 80 ||
        typeof first.body !== 'string' ||
        first.body.length > 400
      ) {
        return {
          field: 'footerColumns[0]',
          message: 'First footer column heading must be ≤ 80 chars and body ≤ 400 chars.',
        };
      }
    }
  }

  if (typeof payload.termsTitle !== 'string' || payload.termsTitle.length < 1 || payload.termsTitle.length > 160) {
    return { field: 'termsTitle', message: 'Terms title must be 1–160 characters.' };
  }
  if (typeof payload.termsContent !== 'string' || payload.termsContent.length < 1 || payload.termsContent.length > 15000) {
    return { field: 'termsContent', message: 'Terms content must be 1–15,000 characters.' };
  }
  if (
    typeof payload.termsVersion !== 'number' ||
    !Number.isInteger(payload.termsVersion) ||
    payload.termsVersion < 1 ||
    payload.termsVersion > 10000
  ) {
    return { field: 'termsVersion', message: 'Terms version must be a whole number between 1 and 10,000.' };
  }

  return null;
}

interface VerifiedAdminContext {
  user: User;
  tokenRefreshed: boolean;
  claimEmail: string | null;
  claimEmailVerified: boolean | null;
  providerId: string | null;
  isBootstrappedAdmin: boolean;
}

async function refreshAndVerifyAdminAuth(
  operation: 'create' | 'update' | 'write',
  path: string
): Promise<VerifiedAdminContext> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new StorefrontSaveError('Please sign in with a verified Admin account before saving.', {
      source: 'auth',
      operation,
      path,
      message: 'No active Firebase Auth session was found.',
      authEmail: null,
      emailVerified: false,
      claimEmailVerified: null,
      providerId: null,
      tokenRefreshed: false,
      isBootstrappedAdmin: false,
    });
  }

  let tokenRefreshed = false;
  try {
    await currentUser.getIdToken(true);
    tokenRefreshed = true;
  } catch {
    tokenRefreshed = false;
  }

  let claimEmail: string | null = currentUser.email ?? null;
  let claimEmailVerified: boolean | null = currentUser.emailVerified;
  let providerId: string | null = currentUser.providerData[0]?.providerId ?? null;
  try {
    const tokenResult = await currentUser.getIdTokenResult(false);
    claimEmail = typeof tokenResult.claims.email === 'string' ? tokenResult.claims.email : claimEmail;
    claimEmailVerified =
      typeof tokenResult.claims.email_verified === 'boolean'
        ? tokenResult.claims.email_verified
        : claimEmailVerified;
    providerId = tokenResult.signInProvider ?? providerId;
  } catch {
    // Keep currentUser snapshot fields
  }

  const bootstrapped = isBootstrappedAdminEmail(claimEmail ?? currentUser.email);

  if (!currentUser.emailVerified || claimEmailVerified !== true) {
    throw new StorefrontSaveError(
      'Your sign-in token does not have a verified email claim. Please sign out and sign back in with Google.',
      {
        source: 'auth',
        operation,
        path,
        message: 'Refreshed Auth ID token email_verified claim is not true.',
        authEmail: claimEmail ?? currentUser.email ?? null,
        emailVerified: currentUser.emailVerified,
        claimEmailVerified,
        providerId,
        tokenRefreshed,
        isBootstrappedAdmin: bootstrapped,
      }
    );
  }

  return {
    user: currentUser,
    tokenRefreshed,
    claimEmail,
    claimEmailVerified,
    providerId,
    isBootstrappedAdmin: bootstrapped,
  };
}

function throwStorefrontFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string,
  ctx: VerifiedAdminContext,
  docExists: boolean | null
): never {
  const errMessage = error instanceof Error ? error.message : String(error);
  const errInfo = {
    error: errMessage,
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  const op: 'create' | 'update' | 'write' =
    operationType === OperationType.CREATE
      ? 'create'
      : operationType === OperationType.UPDATE
      ? 'update'
      : 'write';
  throw new StorefrontSaveError(JSON.stringify(errInfo), {
    source: 'firestore',
    operation: op,
    path,
    message: errMessage,
    authEmail: ctx.claimEmail ?? auth.currentUser?.email ?? null,
    emailVerified: auth.currentUser?.emailVerified ?? false,
    claimEmailVerified: ctx.claimEmailVerified,
    providerId: ctx.providerId,
    tokenRefreshed: ctx.tokenRefreshed,
    isBootstrappedAdmin: ctx.isBootstrappedAdmin,
    docExists,
  });
}

function buildStorefrontPayload(input: Omit<StorefrontSettings, 'updatedAt'>) {
  const cleanCarouselIds = Array.isArray(input.carouselBookIds)
    ? Array.from(
        new Set(
          input.carouselBookIds
            .map((id) => id.trim().slice(0, 128))
            .filter(Boolean)
        )
      ).slice(0, 10)
    : [];

  const cleanCategoryOrder = normalizeHomeCategoryOrder(input.homeCategoryOrder);

  return {
    directBagEnabled: Boolean(input.directBagEnabled),
    amazonEnabled: Boolean(input.amazonEnabled),
    amazonLabel: (input.amazonLabel.trim() || 'Buy on Amazon').slice(0, 80),
    amazonUrlTemplate: input.amazonUrlTemplate.trim().slice(0, 600),
    secondaryEnabled: Boolean(input.secondaryEnabled),
    secondaryLabel: (input.secondaryLabel.trim() || 'Buy Elsewhere').slice(0, 80),
    secondaryUrlTemplate: input.secondaryUrlTemplate.trim().slice(0, 600),
    contactEmail: sanitizeContactEmail(input.contactEmail),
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
    footerBrandTitle: (input.footerBrandTitle ?? '').trim().slice(0, 80),
    footerTagline: (input.footerTagline ?? '').trim().slice(0, 200),
    footerShowNav: Boolean(input.footerShowNav),
    footerNavLinks: (input.footerNavLinks ?? [])
      .slice(0, 10)
      .map((item) => ({
        label: String(item.label ?? '').trim().slice(0, 60),
        target: sanitizeFooterTarget(String(item.target ?? '')),
      }))
      .filter((item) => item.label.length > 0 && item.target.length > 0),
    footerShowColumns: Boolean(input.footerShowColumns),
    footerColumns: (input.footerColumns ?? [])
      .slice(0, 4)
      .map((item) => ({
        heading: String(item.heading ?? '').trim().slice(0, 80),
        body: String(item.body ?? '').trim().slice(0, 400),
      }))
      .filter((item) => item.heading.length > 0 || item.body.length > 0),
    footerShowSocial: Boolean(input.footerShowSocial),
    footerCopyright: (input.footerCopyright ?? '').trim().slice(0, 160),
    termsEnabled: Boolean(input.termsEnabled),
    termsRequiredForNewUsers: Boolean(input.termsRequiredForNewUsers),
    termsTitle: ((input.termsTitle ?? '').trim() || 'Terms & Conditions').slice(0, 160),
    termsContent: ((input.termsContent ?? '').trim() || DEFAULT_TERMS_CONTENT).slice(0, 15000),
    termsVersion: Math.max(1, Math.min(10000, Math.round(Number(input.termsVersion) || 1))),
    termsUpdatedDate: (
      (input.termsUpdatedDate ?? '').trim() || new Date().toISOString().slice(0, 10)
    ).slice(0, 40),
    updatedAt: serverTimestamp(),
  };
}

export async function diagnoseStorefrontWriteAccess(
  draftSettings: Omit<StorefrontSettings, 'updatedAt'>
): Promise<StorefrontWriteDiagnostic> {
  const path = 'settings/storefront';
  const payload = buildStorefrontPayload(draftSettings);
  const preflightErr = validateStorefrontPayloadAgainstRules(payload);

  const currentUser = auth.currentUser;
  if (!currentUser) {
    return {
      source: 'auth',
      operation: 'update',
      path,
      message: 'Not signed in.',
      authEmail: null,
      emailVerified: false,
      claimEmailVerified: null,
      providerId: null,
      tokenRefreshed: false,
      isBootstrappedAdmin: false,
      docExists: null,
    };
  }

  let tokenRefreshed = false;
  try {
    await currentUser.getIdToken(true);
    tokenRefreshed = true;
  } catch {
    tokenRefreshed = false;
  }

  let claimEmail: string | null = currentUser.email ?? null;
  let claimEmailVerified: boolean | null = currentUser.emailVerified;
  let providerId: string | null = currentUser.providerData[0]?.providerId ?? null;
  try {
    const tokenResult = await currentUser.getIdTokenResult(false);
    claimEmail = typeof tokenResult.claims.email === 'string' ? tokenResult.claims.email : claimEmail;
    claimEmailVerified =
      typeof tokenResult.claims.email_verified === 'boolean'
        ? tokenResult.claims.email_verified
        : claimEmailVerified;
    providerId = tokenResult.signInProvider ?? providerId;
  } catch {
    // Keep fallback snapshot
  }

  let docExists: boolean | null = null;
  try {
    const snap = await getDoc(doc(db, 'settings', 'storefront'));
    docExists = snap.exists();
  } catch {
    docExists = null;
  }

  const bootstrapped = isBootstrappedAdminEmail(claimEmail ?? currentUser.email);
  if (preflightErr) {
    return {
      source: 'preflight',
      operation: docExists ? 'update' : 'create',
      path,
      message: preflightErr.message,
      failingField: preflightErr.field,
      authEmail: claimEmail,
      emailVerified: currentUser.emailVerified,
      claimEmailVerified,
      providerId,
      tokenRefreshed,
      isBootstrappedAdmin: bootstrapped,
      docExists,
    };
  }

  return {
    source: claimEmailVerified === true ? 'firestore' : 'auth',
    operation: docExists ? 'update' : 'create',
    path,
    message:
      claimEmailVerified !== true
        ? 'Refreshed token is missing email_verified = true.'
        : 'Auth token claims and client payload checks passed.',
    authEmail: claimEmail,
    emailVerified: currentUser.emailVerified,
    claimEmailVerified,
    providerId,
    tokenRefreshed,
    isBootstrappedAdmin: bootstrapped,
    docExists,
  };
}

export async function saveHomeCategoryOrder(
  order: string[],
  fallbackSettings: Omit<StorefrontSettings, 'updatedAt'>
): Promise<StorefrontSettings> {
  const path = 'settings/storefront';
  const cleanCategoryOrder = normalizeHomeCategoryOrder(order);
  const preflightErr = validateHomeCategoryOrderRule(cleanCategoryOrder);
  if (preflightErr) {
    throw new StorefrontSaveError(preflightErr.message, {
      source: 'preflight',
      operation: 'update',
      path,
      message: preflightErr.message,
      failingField: preflightErr.field,
      authEmail: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? false,
    });
  }

  const ctx = await refreshAndVerifyAdminAuth('update', path);
  const docRef = doc(db, 'settings', 'storefront');

  let docExists = false;
  try {
    const snap = await getDoc(docRef);
    docExists = snap.exists();
  } catch {
    docExists = true;
  }

  if (!docExists) {
    return saveStorefrontSettings({
      ...fallbackSettings,
      homeCategoryOrder: cleanCategoryOrder,
    });
  }

  try {
    await updateDoc(docRef, {
      homeCategoryOrder: cleanCategoryOrder,
      updatedAt: serverTimestamp(),
    });
    return {
      ...fallbackSettings,
      homeCategoryOrder: cleanCategoryOrder,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    throwStorefrontFirestoreError(error, OperationType.UPDATE, path, ctx, true);
  }
}

export async function saveStorefrontSettings(
  input: Omit<StorefrontSettings, 'updatedAt'>
): Promise<StorefrontSettings> {
  const path = 'settings/storefront';
  const payload = buildStorefrontPayload(input);
  const preflightErr = validateStorefrontPayloadAgainstRules(payload);
  if (preflightErr) {
    throw new StorefrontSaveError(preflightErr.message, {
      source: 'preflight',
      operation: 'write',
      path,
      message: preflightErr.message,
      failingField: preflightErr.field,
      authEmail: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? false,
    });
  }

  const ctx = await refreshAndVerifyAdminAuth('write', path);
  const docRef = doc(db, 'settings', 'storefront');

  const returnObj: StorefrontSettings = {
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
    footerBrandTitle: payload.footerBrandTitle,
    footerTagline: payload.footerTagline,
    footerShowNav: payload.footerShowNav,
    footerNavLinks: payload.footerNavLinks,
    footerShowColumns: payload.footerShowColumns,
    footerColumns: payload.footerColumns,
    footerShowSocial: payload.footerShowSocial,
    footerCopyright: payload.footerCopyright,
    termsEnabled: payload.termsEnabled,
    termsRequiredForNewUsers: payload.termsRequiredForNewUsers,
    termsTitle: payload.termsTitle,
    termsContent: payload.termsContent,
    termsVersion: payload.termsVersion,
    termsUpdatedDate: payload.termsUpdatedDate,
    updatedAt: new Date().toISOString(),
  };

  let existingData: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      existingData = snap.data() as Record<string, unknown>;
    }
  } catch (error) {
    // Without the current document, saving would replace all of it: stop instead
    throwStorefrontFirestoreError(error, OperationType.GET, path, ctx, null);
  }

  if (existingData) {
    const normalizeForCompare = (val: unknown): unknown => {
      if (Array.isArray(val)) return val.map(normalizeForCompare);
      if (val && typeof val === 'object') {
        const sorted: Record<string, unknown> = {};
        for (const k of Object.keys(val as Record<string, unknown>).sort()) {
          sorted[k] = normalizeForCompare((val as Record<string, unknown>)[k]);
        }
        return sorted;
      }
      return val;
    };
    const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    const changedKeys: string[] = [];
    for (const [key, value] of Object.entries(payload)) {
      if (key === 'updatedAt') continue;
      if (
        !(key in existingData) ||
        JSON.stringify(normalizeForCompare(existingData[key])) !==
          JSON.stringify(normalizeForCompare(value))
      ) {
        patch[key] = value;
        changedKeys.push(key);
      }
    }
    if (changedKeys.length === 0) {
      return returnObj;
    }

    try {
      await updateDoc(docRef, patch);
      return returnObj;
    } catch (error) {
      const errMessage = error instanceof Error ? error.message : String(error);
      const errInfo = {
        error: errMessage,
        authInfo: {
          userId: auth.currentUser?.uid ?? null,
          email: auth.currentUser?.email ?? null,
          emailVerified: auth.currentUser?.emailVerified ?? null,
          isAnonymous: auth.currentUser?.isAnonymous ?? null,
          tenantId: auth.currentUser?.tenantId ?? null,
          providerInfo:
            auth.currentUser?.providerData?.map((provider) => ({
              providerId: provider.providerId,
              email: provider.email,
            })) || [],
        },
        operationType: OperationType.UPDATE,
        path,
      };
      console.error('Firestore Error: ', JSON.stringify(errInfo));
      throw new StorefrontSaveError(JSON.stringify(errInfo), {
        source: 'firestore',
        operation: 'update',
        path,
        message: `${errMessage} (changed fields: ${changedKeys.join(', ')})`,
        failingField: changedKeys.length === 1 ? changedKeys[0] : changedKeys.slice(0, 6).join(', '),
        authEmail: ctx.claimEmail ?? auth.currentUser?.email ?? null,
        emailVerified: auth.currentUser?.emailVerified ?? false,
        claimEmailVerified: ctx.claimEmailVerified,
        providerId: ctx.providerId,
        tokenRefreshed: ctx.tokenRefreshed,
        isBootstrappedAdmin: ctx.isBootstrappedAdmin,
        docExists: true,
      });
    }
  }

  try {
    await setDoc(docRef, payload);
    return returnObj;
  } catch (error) {
    throwStorefrontFirestoreError(error, OperationType.WRITE, path, ctx, false);
  }
}

export async function seedStarterCatalogToFirestore(books: BookProduct[]): Promise<void> {
  const path = 'products';
  const batch = writeBatch(db);
  const limited = books.slice(0, 10);

  for (const book of limited) {
    const docRef = doc(db, path, book.id);
    const cleanImages = book.images
      .map((img) => sanitizeImageUrl(img, 2000))
      .filter(Boolean)
      .slice(0, 10);
    if (cleanImages.length === 0) continue;
    const payload: Record<string, unknown> = {
      title: book.title.slice(0, 160),
      description: book.description.slice(0, 3000),
      regularPrice: book.regularPrice,
      offerPrice: Math.min(book.offerPrice, book.regularPrice),
      category: book.category.slice(0, 80),
      images: cleanImages,
      isActive: book.isActive,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (book.author) payload.author = book.author.slice(0, 120);
    if (book.language) payload.language = book.language.slice(0, 40);
    if (book.isbn) payload.isbn = book.isbn.slice(0, 40);
    if (book.format) payload.format = book.format.slice(0, 60);
    if (book.pages) payload.pages = book.pages;
    if (book.publicationYear) payload.publicationYear = book.publicationYear;
    if (book.publisher) payload.publisher = book.publisher.slice(0, 120);
    const cleanAmazonUrl = sanitizeExternalHttpUrl(book.amazonUrl, 600);
    if (cleanAmazonUrl) payload.amazonUrl = cleanAmazonUrl;
    const cleanSecondaryUrl = sanitizeExternalHttpUrl(book.secondaryUrl, 600);
    if (cleanSecondaryUrl) payload.secondaryUrl = cleanSecondaryUrl;
    batch.set(docRef, payload);
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// News doc mapping imported from ../data/mappers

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
  const cleanCover = sanitizeImageUrl(input.coverImage, 2000);
  if (cleanCover) {
    payload.coverImage = cleanCover;
  }

  return payload;
}

export async function fetchPublicNews(): Promise<NewsPost[]> {
  const path = 'news';
  try {
    const q = query(collection(db, path), where('isPublished', '==', true));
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
    const snap = await getDocs(collection(db, path));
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
    const cleanCoverImage = sanitizeImageUrl(post.coverImage, 2000);
    if (cleanCoverImage) payload.coverImage = cleanCoverImage;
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
