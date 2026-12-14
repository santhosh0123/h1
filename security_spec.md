# Security Specification & Payload-First TDD (`h1publishing.com`)

## 1. Data Invariants

1. **Product Catalog Integrity (`/products/{productId}`)**:
   - Public storefront visitors may only read (`get` / `list`) documents where `isActive == true`. Inactive/draft books are visible exclusively to verified administrators.
   - Only verified administrators (`isAdmin()`) may create, update, or delete products.
   - `regularPrice` and `offerPrice` must be positive numbers with `offerPrice <= regularPrice`.
   - `images` must be a bounded non-empty list (`1 <= size <= 10`) whose first item is a string within bounds.
   - `createdAt` is immutable and must equal `request.time` on creation; `updatedAt` must equal `request.time` on both creation and update.
   - No shadow/extra fields are allowed beyond the declared schema keys.

2. **Order & PII Isolation (`/orders/{orderId}`)**:
   - Orders contain customer PII (`customerName`, `customerEmail`, `customerPhone`, `shippingAddress`). Reading (`get` / `list`) is strictly restricted to the owning authenticated user (`resource.data.userId == request.auth.uid`) or a verified administrator (`isAdmin()`).
   - Authenticated verified users can create orders for themselves (`userId == request.auth.uid`) with `status == 'confirmed'` and server timestamp `createdAt == request.time`.
   - Updates to `status` (e.g., `dispatched`, `delivered`, `cancelled`) and deletes are restricted to verified administrators. Terminal statuses (`delivered`, `cancelled`) cannot be transitioned by non-admins.

3. **Admin RBAC Protection (`/admins/{adminUid}`)**:
   - Users cannot self-assign admin privileges. Only an existing verified administrator (or bootstrapped verified admin email `kevin.santhosh@gmail.com`) may read list or write `/admins/{adminUid}`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Unauthenticated Product Creation**: Anonymous client attempts `create` on `/products/book-1` -> `PERMISSION_DENIED`.
2. **Non-Admin Verified User Product Edit**: Authenticated non-admin attempts `update` on `/products/book-1` to set `offerPrice: 0.01` -> `PERMISSION_DENIED`.
3. **Email Spoofing Admin Bypass**: User with `email == 'kevin.santhosh@gmail.com'` and `email_verified == false` attempts `create` on `/products/book-2` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Product**: Admin attempts `create` on `/products/book-3` with extra key `shadowAdmin: true` -> `PERMISSION_DENIED`.
5. **Invalid Price Inversion**: Admin attempts `create` on `/products/book-4` with `offerPrice: 99, regularPrice: 40` -> `PERMISSION_DENIED`.
6. **Unbounded Image Array / Empty Images**: Admin attempts `create` on `/products/book-5` with `images: []` -> `PERMISSION_DENIED`.
7. **ID Poisoning Attack**: Admin attempts `create` on `/products/invalid$id..slash` or 200-char ID -> `PERMISSION_DENIED`.
8. **Client Timestamp Forgery**: Admin attempts `create` on `/products/book-6` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
9. **Inactive Product Scraping**: Unauthenticated shopper requests `get` on `/products/draft-book` where `isActive == false` -> `PERMISSION_DENIED`.
10. **Cross-User Order PII Read**: Authenticated user A requests `get` or `list` on `/orders/order-of-user-b` -> `PERMISSION_DENIED`.
11. **Order Identity Spoofing**: Authenticated user A attempts `create` on `/orders/order-99` with `userId: 'user-b'` -> `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation**: Regular user attempts `create` on `/admins/<own_uid>` with `{ role: 'admin' }` -> `PERMISSION_DENIED`.
