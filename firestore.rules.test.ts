/**
 * Security rules tests: each documented attack must be denied, and the matching honest request
 * must be allowed (otherwise a rule that denies everything would pass too).
 * Run with: npm run test:rules
 */
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';

let env: RulesTestEnvironment;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-h1-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

after(async () => {
  await env.cleanup();
});

const past = Timestamp.fromMillis(1_700_000_000_000);

const product = (overrides: Record<string, unknown> = {}) => ({
  title: 'Test Book',
  description: 'A book.',
  regularPrice: 48,
  offerPrice: 38,
  category: 'Fiction',
  images: ['https://example.com/cover.jpg'],
  isActive: true,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...overrides,
});

const settings = (overrides: Record<string, unknown> = {}) => ({
  directBagEnabled: false,
  amazonEnabled: true,
  amazonLabel: 'Buy on Amazon',
  amazonUrlTemplate: '',
  secondaryEnabled: false,
  secondaryLabel: 'Buy elsewhere',
  secondaryUrlTemplate: '',
  updatedAt: serverTimestamp(),
  ...overrides,
});

const profile = (uid: string, overrides: Record<string, unknown> = {}) => ({
  uid,
  fullName: 'Test Reader',
  email: `${uid}@example.com`,
  role: 'customer',
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...overrides,
});

const order = (uid: string, overrides: Record<string, unknown> = {}) => ({
  customerName: 'Test Reader',
  customerEmail: `${uid}@example.com`,
  customerPhone: '0123456789',
  shippingAddress: '1 Test Street',
  city: 'London',
  postalCode: 'N1 1AA',
  items: [
    {
      productId: 'book',
      title: 'Test Book',
      quantity: 1,
      unitPrice: 38,
      image: 'https://example.com/cover.jpg',
    },
  ],
  subtotal: 38,
  status: 'confirmed',
  userId: uid,
  createdAt: serverTimestamp(),
  ...overrides,
});

const media = (overrides: Record<string, unknown> = {}) => ({
  contentType: 'image/png',
  dataBase64: 'AAAAAAAA',
  fileName: 'cover.png',
  byteSize: 6,
  uploadedBy: 'admin',
  createdAt: serverTimestamp(),
  ...overrides,
});

const guest = () => env.unauthenticatedContext().firestore();
const reader = (uid = 'reader') =>
  env
    .authenticatedContext(uid, { email: `${uid}@example.com`, email_verified: true })
    .firestore();
const admin = () =>
  env
    .authenticatedContext('admin', { email: 'admin@example.com', email_verified: true })
    .firestore();

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const saved = { createdAt: past, updatedAt: past };
    await setDoc(doc(db, 'admins/admin'), {
      email: 'admin@example.com',
      role: 'admin',
      createdAt: past,
    });
    await setDoc(doc(db, 'products/active'), product(saved));
    await setDoc(doc(db, 'products/draft'), product({ ...saved, isActive: false }));
    await setDoc(doc(db, 'settings/storefront'), settings({ updatedAt: past }));
    await setDoc(
      doc(db, 'users/reader'),
      profile('reader', {
        ...saved,
        termsAccepted: true,
        termsAcceptedVersion: 3,
        termsAcceptedAt: past,
      })
    );
    await setDoc(doc(db, 'orders/open'), order('reader', { createdAt: past }));
    await setDoc(
      doc(db, 'orders/done'),
      order('reader', { createdAt: past, status: 'delivered' })
    );
  });
});

test('1. products: guests cannot create, admins can', async () => {
  await assertFails(setDoc(doc(guest(), 'products/new'), product()));
  await assertSucceeds(setDoc(doc(admin(), 'products/new'), product()));
});

test('2. products: ordinary users cannot edit, admins can', async () => {
  const change = { title: 'Changed', updatedAt: serverTimestamp() };
  await assertFails(updateDoc(doc(reader(), 'products/active'), change));
  await assertSucceeds(updateDoc(doc(admin(), 'products/active'), change));
});

test('3. an unverified admin email gives no access', async () => {
  const spoofed = env
    .authenticatedContext('admin', { email: 'admin@example.com', email_verified: false })
    .firestore();
  await assertFails(setDoc(doc(spoofed, 'products/new'), product()));
});

test('4. unknown fields are rejected on products and settings', async () => {
  await assertFails(setDoc(doc(admin(), 'products/new'), product({ hidden: true })));
  await assertFails(setDoc(doc(admin(), 'settings/storefront'), settings({ hidden: true })));
  await assertSucceeds(setDoc(doc(admin(), 'settings/storefront'), settings()));
  const fullSettings = settings({
    contactEmail: 'press@h1publishing.com',
    instagramEnabled: true,
    instagramUrl: 'https://instagram.com/h1publishing',
    twitterEnabled: false,
    twitterUrl: 'https://x.com/h1publishing',
    youtubeEnabled: true,
    youtubeUrl: 'https://youtube.com/@h1publishing',
    facebookEnabled: true,
    facebookUrl: 'https://facebook.com/h1publishing',
    linkedinEnabled: false,
    linkedinUrl: 'https://linkedin.com/company/h1',
    threadsEnabled: false,
    threadsUrl: 'https://threads.net/@h1',
    tiktokEnabled: false,
    tiktokUrl: 'https://tiktok.com/@h1',
    pinterestEnabled: false,
    pinterestUrl: 'https://pinterest.com/h1',
    mastodonEnabled: false,
    mastodonUrl: 'https://mastodon.social/@h1',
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
    carouselBookIds: ['active'],
    homeCategoryOrder: ['Fiction'],
    homeNewsletterEnabled: false,
    homeNewsletterEyebrow: 'Press Dispatch',
    homeNewsletterTitle: '',
    homeNewsletterDescription: '',
    homeNewsletterCtaLabel: 'Read Dispatch',
    homeNewsletterNewsId: '',
    homeNewsletterPosition: 'top',
    footerBrandTitle: 'h1 Publishing',
    footerTagline: 'Independent publishing',
    footerShowNav: true,
    footerNavLinks: [{ label: 'Home', target: 'home' }],
    footerShowColumns: true,
    footerColumns: [{ heading: 'Press', body: 'Notes' }],
    footerShowSocial: true,
    footerCopyright: '© {year} h1 Publishing',
    termsEnabled: true,
    termsRequiredForNewUsers: true,
    termsTitle: 'Terms & Conditions',
    termsContent: 'Terms body',
    termsVersion: 1,
    termsUpdatedDate: '2026-12-25',
  });
  await assertSucceeds(setDoc(doc(admin(), 'settings/storefront'), fullSettings));
  await assertSucceeds(
    updateDoc(doc(admin(), 'settings/storefront'), {
      facebookEnabled: false,
      facebookUrl: 'https://facebook.com/updated',
      updatedAt: serverTimestamp(),
    })
  );
});

test('5. the offer price cannot exceed the regular price', async () => {
  await assertFails(
    setDoc(doc(admin(), 'products/new'), product({ regularPrice: 10, offerPrice: 20 }))
  );
});

test('6. unsafe addresses are rejected', async () => {
  for (const image of ['javascript:alert(1)', 'data:text/html,x', '//evil.example/x.png']) {
    await assertFails(setDoc(doc(admin(), 'products/new'), product({ images: [image] })));
  }
  await assertFails(
    setDoc(doc(admin(), 'products/new'), product({ amazonUrl: 'javascript:alert(1)' }))
  );
  await assertFails(
    setDoc(
      doc(admin(), 'settings/storefront'),
      settings({ footerNavLinks: [{ label: 'Bad', target: 'javascript:alert(1)' }] })
    )
  );
  await assertSucceeds(
    setDoc(doc(admin(), 'products/new'), product({ heroCoverImage: '/media/123-abc-cover' }))
  );
});

test('7. malformed document ids are rejected', async () => {
  await assertFails(setDoc(doc(admin(), 'products', 'bad id!'), product()));
  await assertFails(setDoc(doc(admin(), 'products', 'a'.repeat(129)), product()));
});

test('8. clients cannot forge timestamps', async () => {
  const db = reader('newcomer');
  await assertFails(setDoc(doc(db, 'users/newcomer'), profile('newcomer', { createdAt: past })));
  await assertSucceeds(setDoc(doc(db, 'users/newcomer'), profile('newcomer')));
});

test('9. drafts are hidden from the public', async () => {
  await assertFails(getDoc(doc(guest(), 'products/draft')));
  await assertFails(getDocs(collection(guest(), 'products')));
  await assertSucceeds(getDoc(doc(guest(), 'products/active')));
  await assertSucceeds(
    getDocs(query(collection(guest(), 'products'), where('isActive', '==', true)))
  );
  await assertSucceeds(getDocs(collection(admin(), 'products')));
});

test('10. readers cannot see other people\'s orders', async () => {
  await assertFails(getDoc(doc(reader('stranger'), 'orders/open')));
  await assertSucceeds(getDoc(doc(reader(), 'orders/open')));
});

test('11. orders must match the signed-in reader', async () => {
  const db = reader();
  await assertFails(setDoc(doc(db, 'orders/new'), order('stranger')));
  await assertFails(
    setDoc(doc(db, 'orders/new'), order('reader', { customerEmail: 'stranger@example.com' }))
  );
  await assertFails(setDoc(doc(db, 'orders/new'), order('reader', { subtotal: 1 })));
  await assertSucceeds(setDoc(doc(db, 'orders/new'), order('reader')));
});

test('12. readers cannot promote themselves or roll back accepted terms', async () => {
  const mine = doc(reader(), 'users/reader');
  await assertFails(updateDoc(mine, { role: 'admin', updatedAt: serverTimestamp() }));
  await assertFails(
    setDoc(doc(reader(), 'admins/reader'), {
      email: 'reader@example.com',
      role: 'admin',
      createdAt: serverTimestamp(),
    })
  );
  const accept = (termsAcceptedVersion: number) => ({
    termsAccepted: true,
    termsAcceptedVersion,
    termsAcceptedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await assertFails(updateDoc(mine, accept(2)));
  await assertSucceeds(updateDoc(mine, accept(4)));
});

test('13. finished orders are locked, even for admins', async () => {
  await assertFails(updateDoc(doc(admin(), 'orders/done'), { status: 'confirmed' }));
  await assertSucceeds(updateDoc(doc(admin(), 'orders/open'), { status: 'dispatched' }));
});

test('14. media rejects unsafe file names and wrong sizes', async () => {
  await assertFails(setDoc(doc(admin(), 'media/new'), media({ fileName: '../secret.png' })));
  await assertFails(setDoc(doc(admin(), 'media/new'), media({ byteSize: 5000 })));
  await assertSucceeds(setDoc(doc(admin(), 'media/new'), media()));
});

// --- Digital editions ---

const ebookPage = (overrides: Record<string, unknown> = {}) => ({
  page: 1,
  contentType: 'image/webp',
  dataBase64: 'AAAAAAAA',
  byteSize: 6,
  width: 1200,
  height: 1800,
  uploadedBy: 'admin',
  createdAt: serverTimestamp(),
  ...overrides,
});

const ebookSettings = (overrides: Record<string, unknown> = {}) => ({
  enabled: true,
  price: 9.99,
  currency: 'USD',
  pageCount: 1,
  updatedAt: serverTimestamp(),
  updatedBy: 'admin',
  ...overrides,
});

const grant = (uid: string, overrides: Record<string, unknown> = {}) => ({
  productId: 'active',
  uid,
  email: `${uid}@example.com`,
  source: 'manual',
  grantedBy: 'admin',
  grantedAt: serverTimestamp(),
  ...overrides,
});

async function seedEbook() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'ebooks/active'), ebookSettings({ updatedAt: past }));
    await setDoc(doc(db, 'ebooks/active/pages/p0001'), ebookPage({ createdAt: past }));
    await setDoc(doc(db, 'users/owner/ebookAccess/active'), grant('owner', { grantedAt: past }));
  });
}

test('15. e-book pages are hidden from guests, other readers and order forgers', async () => {
  await seedEbook();
  const page = 'ebooks/active/pages/p0001';
  await assertFails(getDoc(doc(guest(), page)));
  await assertFails(getDoc(doc(reader(), page)));
  // A reader can create their own "confirmed" order; that must not unlock the book
  await assertSucceeds(
    setDoc(doc(reader(), 'orders/forged'), order('reader', { createdAt: serverTimestamp() }))
  );
  await assertFails(getDoc(doc(reader(), page)));
  const unverifiedOwner = env
    .authenticatedContext('owner', { email: 'owner@example.com', email_verified: false })
    .firestore();
  await assertFails(getDoc(doc(unverifiedOwner, page)));
  await assertFails(getDocs(collection(reader('owner'), 'ebooks/active/pages')));
});

test('16. owners and admins can read e-book pages', async () => {
  await seedEbook();
  await assertSucceeds(getDoc(doc(reader('owner'), 'ebooks/active/pages/p0001')));
  await assertSucceeds(getDoc(doc(admin(), 'ebooks/active/pages/p0001')));
  await assertSucceeds(getDocs(collection(admin(), 'ebooks/active/pages')));
});

test('17. readers cannot give themselves an e-book', async () => {
  await assertFails(setDoc(doc(reader(), 'users/reader/ebookAccess/active'), grant('reader', { grantedBy: 'reader' })));
  await assertFails(setDoc(doc(reader(), 'ebooks/active/pages/p0001'), ebookPage({ uploadedBy: 'reader' })));
  await assertFails(setDoc(doc(reader(), 'ebooks/active'), ebookSettings({ updatedBy: 'reader' })));
  await assertSucceeds(setDoc(doc(admin(), 'users/reader/ebookAccess/active'), grant('reader')));
  // Grants are fixed once made
  await assertFails(updateDoc(doc(admin(), 'users/reader/ebookAccess/active'), { email: 'x@example.com' }));
});

test('18. readers see only their own e-book grants', async () => {
  await seedEbook();
  await assertSucceeds(getDocs(collection(reader('owner'), 'users/owner/ebookAccess')));
  await assertFails(getDocs(collection(reader(), 'users/owner/ebookAccess')));
  await assertFails(getDoc(doc(reader(), 'users/owner/ebookAccess/active')));
  await assertFails(getDocs(collectionGroup(reader(), 'ebookAccess')));
  await assertSucceeds(getDocs(collectionGroup(admin(), 'ebookAccess')));
});

test('19. e-book sale settings are public to read and validated on write', async () => {
  await seedEbook();
  await assertSucceeds(getDoc(doc(guest(), 'ebooks/active')));
  // Cannot go on sale with no pages, or for free
  await assertFails(setDoc(doc(admin(), 'ebooks/new'), ebookSettings({ pageCount: 0 })));
  await assertFails(setDoc(doc(admin(), 'ebooks/new'), ebookSettings({ price: 0 })));
  await assertFails(setDoc(doc(admin(), 'ebooks/new'), ebookSettings({ currency: 'XYZ' })));
  await assertSucceeds(setDoc(doc(admin(), 'ebooks/new'), ebookSettings({ enabled: false, pageCount: 0, price: 0 })));
  await assertFails(setDoc(doc(admin(), 'ebooks/new/pages/page-1'), ebookPage()));
  await assertFails(setDoc(doc(admin(), 'ebooks/new/pages/p0001'), ebookPage({ contentType: 'application/pdf' })));
  await assertSucceeds(setDoc(doc(admin(), 'ebooks/new/pages/p0001'), ebookPage()));
});
