// Digital editions: the per-book sale settings, the page images, and who may read them.
// Access is enforced by firestore.rules: page images can only be read by admins and by
// readers who have a users/{uid}/ebookAccess/{productId} document.
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

export type EbookCurrency = 'USD' | 'INR' | 'EUR' | 'GBP';
export const EBOOK_CURRENCIES: EbookCurrency[] = ['USD', 'INR', 'EUR', 'GBP'];

export interface EbookSettings {
  productId: string;
  /** When false nobody can buy the e-book; readers who already own it can still read it. */
  enabled: boolean;
  price: number;
  currency: EbookCurrency;
  pageCount: number;
  pageWidth?: number;
  pageHeight?: number;
  updatedAt?: string;
}

export interface EbookPageImage {
  page: number;
  contentType: string;
  dataBase64: string;
  width: number;
  height: number;
}

export interface EbookAccessGrant {
  uid: string;
  productId: string;
  email: string;
  source: 'manual';
  grantedAt?: string;
}

export function formatEbookPrice(price: number, currency: EbookCurrency): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(price);
  } catch {
    return `${currency} ${price.toFixed(2)}`;
  }
}

export function pageDocId(page: number): string {
  return `p${String(page).padStart(4, '0')}`;
}

function toIso(val: unknown): string | undefined {
  return val instanceof Timestamp ? val.toDate().toISOString() : undefined;
}

function mapSettings(productId: string, data: Record<string, unknown>): EbookSettings {
  const currency = EBOOK_CURRENCIES.includes(data.currency as EbookCurrency)
    ? (data.currency as EbookCurrency)
    : 'USD';
  return {
    productId,
    enabled: data.enabled === true,
    price: typeof data.price === 'number' ? data.price : 0,
    currency,
    pageCount: typeof data.pageCount === 'number' ? data.pageCount : 0,
    pageWidth: typeof data.pageWidth === 'number' ? data.pageWidth : undefined,
    pageHeight: typeof data.pageHeight === 'number' ? data.pageHeight : undefined,
    updatedAt: toIso(data.updatedAt),
  };
}

function requireUid(): string {
  const user = auth.currentUser;
  if (!user?.uid) throw new Error('Please sign in first.');
  if (!user.emailVerified) {
    throw new Error('Please sign in with a verified admin account first.');
  }
  return user.uid;
}

export async function fetchEbookSettings(productId: string): Promise<EbookSettings | null> {
  const snap = await getDoc(doc(db, 'ebooks', productId));
  return snap.exists() ? mapSettings(productId, snap.data()) : null;
}

/** Saves the sale switch, price and currency. Page details are kept as they are. */
export async function saveEbookSaleSettings(
  productId: string,
  input: { enabled: boolean; price: number; currency: EbookCurrency }
): Promise<EbookSettings> {
  const current = await fetchEbookSettings(productId);
  const pageCount = current?.pageCount ?? 0;
  const price = Math.round(Math.max(0, Math.min(100000, input.price)) * 100) / 100;
  if (input.enabled && pageCount < 1) {
    throw new Error('Upload the PDF before putting the e-book on sale.');
  }
  if (input.enabled && price <= 0) {
    throw new Error('Set a price above zero before putting the e-book on sale.');
  }
  await writeSettings(productId, {
    enabled: input.enabled,
    price,
    currency: input.currency,
    pageCount,
    pageWidth: current?.pageWidth,
    pageHeight: current?.pageHeight,
  });
  return { ...(current ?? { productId, pageCount: 0 }), productId, enabled: input.enabled, price, currency: input.currency };
}

async function writeSettings(
  productId: string,
  s: Omit<EbookSettings, 'productId' | 'updatedAt'>
): Promise<void> {
  const payload: Record<string, unknown> = {
    enabled: s.enabled,
    price: s.price,
    currency: s.currency,
    pageCount: s.pageCount,
    updatedAt: serverTimestamp(),
    updatedBy: requireUid(),
  };
  if (s.pageWidth) payload.pageWidth = Math.round(s.pageWidth);
  if (s.pageHeight) payload.pageHeight = Math.round(s.pageHeight);
  await setDoc(doc(db, 'ebooks', productId), payload);
}

/**
 * Deletes page documents from `firstPage` on. Pages up to `knownLastPage` are deleted by id,
 * which downloads nothing; a final query sweeps up any strays, such as from a cancelled upload.
 */
async function deletePagesFrom(
  productId: string,
  firstPage: number,
  knownLastPage = 0
): Promise<void> {
  for (let p = Math.max(1, firstPage); p <= knownLastPage; p += 1) {
    await deleteDoc(doc(db, 'ebooks', productId, 'pages', pageDocId(p)));
  }
  const pages = collection(db, 'ebooks', productId, 'pages');
  for (; ;) {
    const snap = await getDocs(query(pages, where('page', '>=', Math.max(1, firstPage)), limit(10)));
    if (snap.empty) return;
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  }
}

export interface EbookUploadProgress {
  done: number;
  total: number;
}

/**
 * Converts the PDF to page images in this browser and uploads them one page at a time.
 * While it runs the e-book is taken off sale and shows as unavailable to owners; the previous
 * sale switch is restored once every page is in.
 */
export async function uploadEbookFromPdf(
  productId: string,
  file: File,
  onProgress: (p: EbookUploadProgress) => void,
  signal?: AbortSignal
): Promise<EbookSettings> {
  const uid = requireUid();
  const { countPdfPages, renderPdfToPageImages } = await import('../lib/pdfToPageImages');
  // Check the file opens before taking the current e-book offline
  await countPdfPages(file);
  const previous = await fetchEbookSettings(productId);
  const sale = {
    enabled: previous?.enabled ?? false,
    price: previous?.price ?? 0,
    currency: previous?.currency ?? ('USD' as EbookCurrency),
  };

  await writeSettings(productId, { ...sale, enabled: false, pageCount: 0 });

  let firstWidth = 0;
  let firstHeight = 0;
  const total = await renderPdfToPageImages(
    file,
    async (page, pageTotal) => {
      if (page.page === 1) {
        firstWidth = page.width;
        firstHeight = page.height;
      }
      await setDoc(doc(db, 'ebooks', productId, 'pages', pageDocId(page.page)), {
        page: page.page,
        contentType: page.contentType,
        dataBase64: page.dataBase64,
        byteSize: page.byteSize,
        width: page.width,
        height: page.height,
        uploadedBy: uid,
        createdAt: serverTimestamp(),
      });
      onProgress({ done: page.page, total: pageTotal });
    },
    { signal }
  );

  // Remove pages left over from a longer, earlier upload
  await deletePagesFrom(productId, total + 1, previous?.pageCount ?? 0);

  const finished = {
    ...sale,
    enabled: sale.enabled && sale.price > 0,
    pageCount: total,
    pageWidth: firstWidth || undefined,
    pageHeight: firstHeight || undefined,
  };
  await writeSettings(productId, finished);
  return { productId, ...finished };
}

/** Deletes every page image and the sale settings. Access grants are kept. */
export async function deleteEbook(productId: string): Promise<void> {
  const current = await fetchEbookSettings(productId);
  await deletePagesFrom(productId, 1, current?.pageCount ?? 0);
  await deleteDoc(doc(db, 'ebooks', productId));
}

export async function fetchEbookPage(productId: string, page: number): Promise<EbookPageImage> {
  const snap = await getDoc(doc(db, 'ebooks', productId, 'pages', pageDocId(page)));
  if (!snap.exists()) throw new Error(`Page ${page} is missing.`);
  const data = snap.data();
  return {
    page,
    contentType: String(data.contentType),
    dataBase64: String(data.dataBase64),
    width: Number(data.width) || 1,
    height: Number(data.height) || 1,
  };
}

export async function hasEbookAccess(uid: string, productId: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'ebookAccess', productId));
    return snap.exists();
  } catch {
    return false;
  }
}

function mapGrant(data: Record<string, unknown>): EbookAccessGrant {
  return {
    uid: String(data.uid ?? ''),
    productId: String(data.productId ?? ''),
    email: String(data.email ?? ''),
    source: 'manual',
    grantedAt: toIso(data.grantedAt),
  };
}

export async function fetchMyEbookGrants(uid: string): Promise<EbookAccessGrant[]> {
  const snap = await getDocs(collection(db, 'users', uid, 'ebookAccess'));
  return snap.docs.map((d) => mapGrant(d.data()));
}

export async function fetchAllEbookGrantsAdmin(): Promise<EbookAccessGrant[]> {
  const snap = await getDocs(collectionGroup(db, 'ebookAccess'));
  return snap.docs.map((d) => mapGrant(d.data()));
}

export async function grantEbookAccess(
  reader: { uid: string; email: string },
  productId: string
): Promise<void> {
  const grantedBy = requireUid();
  const ref = doc(db, 'users', reader.uid, 'ebookAccess', productId);
  // Grants cannot be edited, so granting twice is a no-op rather than an error
  if ((await getDoc(ref)).exists()) return;
  await setDoc(ref, {
    productId,
    uid: reader.uid,
    email: reader.email.trim(),
    source: 'manual',
    grantedBy,
    grantedAt: serverTimestamp(),
  });
}

export async function revokeEbookAccess(uid: string, productId: string): Promise<void> {
  requireUid();
  await deleteDoc(doc(db, 'users', uid, 'ebookAccess', productId));
}
