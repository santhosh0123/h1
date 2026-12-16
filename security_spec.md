# Security Specification (`h1publishing.com`)

## 1. Data Invariants & Access Boundaries

1. **Product Catalog Integrity (`/products/{productId}`)**:
   - Public storefront visitors may only read (`get` / `list`) documents where `isActive == true`. Draft/inactive books are visible exclusively to verified administrators.
   - Only verified administrators (`isAdmin()`) may create, update, or delete products.
   - `regularPrice` and `offerPrice` must be positive numbers with `offerPrice <= regularPrice`.
   - `images` must be a bounded non-empty list (`1 <= size <= 10`) whose items use safe `https://`, `http://`, `plate://`, or local `/` paths (`isSafeImageUri`), while `amazonUrl`, `secondaryUrl`, and `buyLinks[0].url` must match `https?://` (`isSafeHttpUrl`).
   - `createdAt` is immutable and must equal `request.time` on creation; `updatedAt` must equal `request.time` on both creation and update.
   - No shadow/extra fields are allowed beyond the declared schema keys.

2. **Storefront Settings & Terms Configuration (`/settings/storefront`)**:
   - Public visitors may read `settings/storefront` directly (`allow get`), while collection listing (`allow list`) and writes (`create`, `update`) are strictly limited to verified administrators (`isAdmin()`). `delete` is denied (`allow delete: if false`).
   - Social links must pass `isSafeHttpUrl`, and `footerNavLinks[0].target` must match an approved page slug, internal path (`/path`), `mailto:` address, or `https?://` URL.
   - Terms & Conditions settings (`termsEnabled`, `termsRequiredForNewUsers`, `termsTitle`, `termsContent`, `termsVersion`, `termsUpdatedDate`) are bounded and typed (`termsVersion` integer `1..10000`, `termsContent` `1..15000` chars).

3. **User Profiles & Terms Acceptance (`/users/{userId}`)**:
   - Private profile reads (`get`) are restricted to the owning verified user (`request.auth.uid == userId`) or verified administrators (`isAdmin()`). Listing all users is admin-only.
   - Users can create only their own profile (`uid == request.auth.uid`, `email == request.auth.token.email`, `role == 'customer'`). New non-admin users who must accept Terms first do not have `/users/{uid}` created until they explicitly accept (`termsAccepted == true`, `termsAcceptedAt == request.time`).
   - Updates prohibit changing `uid`, `email`, `role`, or `createdAt`. Action 1 updates profile fields (`fullName`, `phone`, `shippingAddress`, `city`, `postalCode`, `updatedAt`) and blocks non-admins from mutating a profile while `termsAccepted == false`. Action 2 lets the owning user record or upgrade Terms acceptance monotonically (`incoming().termsAccepted == true`, `incoming().termsAcceptedAt == request.time`, `incoming().termsAcceptedVersion >= existing().termsAcceptedVersion`).

4. **Order & PII Isolation (`/orders/{orderId}`)**:
   - Reading (`get` / `list`) is strictly restricted to the owning authenticated user (`resource.data.userId == request.auth.uid`) or a verified administrator (`isAdmin()`).
   - Verified users can create orders only for themselves (`userId == request.auth.uid`) with `status == 'confirmed'`, `createdAt == request.time`, and schema-validated line items (`productId`, `title`, `quantity`, `unitPrice`, `image`).

5. **Admin RBAC Protection (`/admins/{adminUid}`)**:
   - Users cannot self-assign admin privileges. Only verified administrators may read list or write `/admins/{adminUid}`.

## 2. Adversarial Test Matrix

1. **Unauthenticated Product Creation**: Anonymous client attempts `create` on `/products/book-1` -> `PERMISSION_DENIED`.
2. **Non-Admin Verified User Product Edit**: Authenticated non-admin attempts `update` on `/products/book-1` to set `offerPrice: 0.01` -> `PERMISSION_DENIED`.
3. **Email Spoofing Admin Bypass**: User with admin email and `email_verified == false` attempts `create` on `/products/book-2` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Product**: Admin attempts `create` on `/products/book-3` with extra key `shadowAdmin: true` -> `PERMISSION_DENIED`.
5. **Invalid Price Inversion**: Admin attempts `create` on `/products/book-4` with `offerPrice: 99, regularPrice: 40` -> `PERMISSION_DENIED`.
6. **Unsafe Image URI / Javascript URL Injection**: Admin attempts `create` on `/products/book-5` with `images: ["javascript:alert(1)"]` or `amazonUrl: "javascript:alert(1)"` -> `PERMISSION_DENIED`.
7. **ID Poisoning Attack**: Admin attempts `create` on `/products/invalid$id..slash` or 200-char ID -> `PERMISSION_DENIED`.
8. **Client Timestamp Forgery**: Client attempts `create` on `/products/book-6` or `/users/<uid>` with backdated `createdAt` or `termsAcceptedAt` -> `PERMISSION_DENIED`.
9. **Inactive Product Scraping**: Unauthenticated shopper requests `get` on `/products/draft-book` where `isActive == false` -> `PERMISSION_DENIED`.
10. **Cross-User Order & Profile PII Read**: Authenticated user A requests `get` or `list` on `/orders/order-of-user-b` or `/users/user-b` -> `PERMISSION_DENIED`.
11. **Order Identity Spoofing or Unbounded Line Item**: Authenticated user A attempts `create` on `/orders/order-99` with `userId: 'user-b'` or `items: [{ productId: 'x', quantity: -5 }]` -> `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation & Terms Bypass**: Regular user attempts `create` on `/admins/<own_uid>` or `update` on `/users/<own_uid>` setting `role: 'admin'` or downgrading `termsAcceptedVersion` -> `PERMISSION_DENIED`.
