# Security Specification (`h1publishing.com`)

## 1. Data Invariants & Access Boundaries

1. **Product Catalog Integrity (`/products/{productId}`)**:
   - Public storefront visitors may only read (`get` / `list`) documents where `isActive == true`. Draft/inactive books are visible exclusively to verified administrators.
   - Only verified administrators (`isAdmin()`) may create, update, or delete products. Static checks (`isVerified`, `isValidId`, `isValidProduct`) run before the `exists(/admins/{uid})` lookup.
   - `regularPrice` and `offerPrice` must be positive numbers with `offerPrice <= regularPrice`.
   - `images` must be a bounded non-empty list (`1 <= size <= 10`) whose items use whitespace-free `https://`, `http://`, `plate://`, or local `/` paths (`isSafeImageUri`), while `amazonUrl`, `secondaryUrl`, and `buyLinks[0].url` must match whitespace-free `https?://` (`isSafeHttpUrl`).
   - `createdAt` is immutable and must equal `request.time` on creation; `updatedAt` must equal `request.time` on both creation and update.
   - No shadow/extra fields are allowed beyond the declared schema keys.

2. **Storefront Settings & Terms Configuration (`/settings/storefront`)**:
   - Public visitors may read `settings/storefront` directly (`allow get`), while collection listing (`allow list`) and writes (`create`, `update`) are strictly limited to verified administrators (`isAdmin()`). `delete` is denied (`allow delete: if false`).
   - Validated via compact split helpers (`isValidStorefrontCore` + `isValidStorefrontContent`) enforcing `keys().size() <= 60`, exact `hasAll` required keys and `hasOnly` allowlist matching `firebase-blueprint.json`, email format checks (`isSafeEmail`), whitespace-free `https?://` social links, safe footer navigation targets (`isSafeFooterTarget`), bounded arrays (`carouselBookIds <= 10`, `homeCategoryOrder <= 25`, `footerNavLinks <= 10`, `footerColumns <= 4`), and typed Terms & Conditions fields (`termsVersion` integer `1..10000`, `termsContent` `1..15000` chars).

3. **User Profiles & Terms Acceptance (`/users/{userId}`)**:
   - Private profile reads (`get`) are restricted to the owning verified user (`request.auth.uid == userId`) or verified administrators (`isAdmin()`). Listing all users is admin-only.
   - Users can create only their own profile (`uid == request.auth.uid`, `email == request.auth.token.email`, `isSafeEmail(email)`, `role == 'customer'`). New non-admin users who must accept Terms first do not have `/users/{uid}` created until they explicitly accept (`termsAccepted == true`, `termsAcceptedAt == request.time`).
   - Updates prohibit changing `uid`, `email`, `role`, or `createdAt`. Action 1 updates profile fields (`fullName`, `phone`, `shippingAddress`, `city`, `postalCode`, `updatedAt`) and blocks non-admins from mutating a profile while `termsAccepted == false`. Action 2 lets the owning user record or upgrade Terms acceptance monotonically (`incoming().termsAccepted == true`, `incoming().termsAcceptedAt == request.time`, `incoming().termsAcceptedVersion >= existing().termsAcceptedVersion`).

4. **Order & PII Isolation (`/orders/{orderId}`)**:
   - Reading (`get` / `list`) is strictly restricted to the owning authenticated user (`resource.data.userId == request.auth.uid`) or a verified administrator (`isAdmin()`).
   - Verified users can create orders only for themselves (`userId == request.auth.uid`, `customerEmail.lower() == request.auth.token.email.lower()`) with `status == 'confirmed'`, `createdAt == request.time`, safe item image URI (`isSafeImageUri`), and `subtotal >= items[0].unitPrice`.
   - Terminal order states (`delivered` and `cancelled`) are **permanently locked**: no subsequent status updates are allowed, including by admins.

5. **Admin RBAC Protection (`/admins/{adminUid}`)**:
   - Users cannot self-assign admin privileges. Only verified administrators (bootstrapped verified emails `kevin.santhosh@gmail.com` / `thomas.santhosh@gmail.com` or existing `/admins/{uid}` members) may list or write `/admins/{adminUid}`. Emails must pass `isSafeEmail`.

6. **Media Asset Integrity (`/media/{mediaId}`)**:
   - Public `get` by valid ID only; `list` and `create`/`delete` are restricted to verified administrators; `update` is denied (immutable).
   - `contentType` is allowlisted to raster image types (`jpeg`, `png`, `webp`, `avif`, `gif`), `dataBase64` is bounded (`4..920000` chars), `byteSize` is bounded (`1..690000` and `<= dataBase64.size()`), and `fileName` rejects slashes and `..` traversal sequences.

## 2. Adversarial Test Matrix

1. **Unauthenticated Product Creation**: Anonymous client attempts `create` on `/products/book-1` -> `PERMISSION_DENIED`.
2. **Non-Admin Verified User Product Edit**: Authenticated non-admin attempts `update` on `/products/book-1` to set `offerPrice: 0.01` -> `PERMISSION_DENIED`.
3. **Email Spoofing Admin Bypass**: User with admin email and `email_verified == false` attempts `create` on `/products/book-2` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Product or Settings**: Admin attempts `create`/`update` with extra key `shadowAdmin: true` -> `PERMISSION_DENIED`.
5. **Invalid Price Inversion**: Admin attempts `create` on `/products/book-4` with `offerPrice: 99, regularPrice: 40` -> `PERMISSION_DENIED`.
6. **Unsafe Image URI / Javascript URL Injection**: Admin attempts `create` on `/products/book-5` with `images: ["javascript:alert(1)"]`, `amazonUrl: "https://example.com evil"`, or footer target `"//evil.com"` -> `PERMISSION_DENIED`.
7. **ID Poisoning Attack**: Admin attempts `create` on `/products/invalid$id..slash` or 200-char ID -> `PERMISSION_DENIED`.
8. **Client Timestamp Forgery**: Client attempts `create` on `/products/book-6` or `/users/<uid>` with backdated `createdAt` or `termsAcceptedAt` -> `PERMISSION_DENIED`.
9. **Inactive Product Scraping**: Unauthenticated shopper requests `get` on `/products/draft-book` where `isActive == false` -> `PERMISSION_DENIED`.
10. **Cross-User Order & Profile PII Read**: Authenticated user A requests `get` or `list` on `/orders/order-of-user-b` or `/users/user-b` -> `PERMISSION_DENIED`.
11. **Order Identity / Email Spoofing or Invalid Line Item**: Authenticated user A attempts `create` on `/orders/order-99` with `userId: 'user-b'`, mismatched `customerEmail`, unsafe `image`, or `subtotal < unitPrice` -> `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation & Terms Bypass**: Regular user attempts `create` on `/admins/<own_uid>` or `update` on `/users/<own_uid>` setting `role: 'admin'` or downgrading `termsAcceptedVersion` -> `PERMISSION_DENIED`.
13. **Terminal Order Status Tampering**: Admin attempts `update` on `/orders/delivered-order` changing `status` from `'delivered'` to `'confirmed'` (or `'cancelled'` to `'dispatched'`) -> `PERMISSION_DENIED`.
14. **Media Filename Traversal / Oversized Payload**: Admin attempts `create` on `/media/m-1` with `fileName: "../evil.png"` or `byteSize > dataBase64.size()` -> `PERMISSION_DENIED`.
