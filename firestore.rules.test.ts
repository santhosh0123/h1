/**
 * Security Rules Specification Verification Harness (Dirty Dozen Test Cases)
 * Documents expected PERMISSION_DENIED outcomes for adversarial payloads against firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: 'products' | 'orders' | 'admins';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Product Creation',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isAdmin() rejects unauthenticated request.auth == null.',
  },
  {
    id: 2,
    name: 'Non-Admin Verified User Product Edit',
    collection: 'products',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Standard verified user lacks /admins/{uid} document and admin email.',
  },
  {
    id: 3,
    name: 'Email Spoofing Admin Bypass',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isVerified() requires request.auth.token.email_verified == true.',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Product',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidProduct() enforces keys().hasOnly([...]) strictly.',
  },
  {
    id: 5,
    name: 'Invalid Price Inversion',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidProduct() enforces data.offerPrice <= data.regularPrice.',
  },
  {
    id: 6,
    name: 'Empty Images Array',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidProduct() requires data.images.size() >= 1 && <= 10.',
  },
  {
    id: 7,
    name: 'ID Poisoning Attack',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId() enforces ^[a-zA-Z0-9_\\-]+$ and size <= 128.',
  },
  {
    id: 8,
    name: 'Client Timestamp Forgery',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Rule mandates incoming().createdAt == request.time.',
  },
  {
    id: 9,
    name: 'Inactive Product Scraping',
    collection: 'products',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'Public read requires existing().isActive == true.',
  },
  {
    id: 10,
    name: 'Cross-User Order PII Read',
    collection: 'orders',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'Order PII read requires existing().userId == request.auth.uid || isAdmin().',
  },
  {
    id: 11,
    name: 'Order Identity Spoofing',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Order create requires incoming().userId == request.auth.uid.',
  },
  {
    id: 12,
    name: 'Self-Assigned Admin Escalation',
    collection: 'admins',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Admin creation requires isAdmin() on caller.',
  },
];
