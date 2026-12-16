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

export async function fetchStorefrontSettings(): Promise<StorefrontSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'storefront'));
    if (!snap.exists()) {
      return DEFAULT_STOREFRONT_SETTINGS;
    }
    return mapStorefrontSettingsData(snap.data() as Record<string, unknown>);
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

  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    throw new Error('Please sign in with a verified Admin account before saving storefront settings.');
  }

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
