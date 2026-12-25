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
