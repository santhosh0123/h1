# Security Hardening & Full-App Scan Plan

This plan covers the Firestore security rule hardening and the verified code/server fixes found during the full read-only scan of the **h1 Publishing** codebase (`bun audit` checked 443 packages and found **0** package vulnerabilities).

---

## 1. Firestore Security Rules Hardening (`/firestore.rules`)

All existing access boundaries remain intact—keeping verified bootstrapped admin emails plus the `/admins/{uid}` collection as you selected—while closing every gap identified in the scan:

1. **Compact, reliable `settings/storefront` validation (replaces the relaxed size-cap rule and removes dead helpers)**:
   - Remove the unused legacy helper chain (`isValidHomeCategoryOrder`, `storefrontAllowedKeys`, `isOptBool`, `isOptStr`, `isOptHttpUrl`, `isSafeFooterTarget`, old `isValidStorefrontSettings`) that triggered the earlier rule evaluation error.
   - Replace with a lean, low-expression `isValidStorefrontSettings(data)` check that preserves safe admin saves on the single `settings/storefront` document while validating:
     - Verified admin access (`isAdmin()`), valid ID (`settingId == 'storefront'`), and server timestamp (`incoming().updatedAt == request.time`).
     - Bounded key count (`<= 70`) and exact allowed field names (keeping `hasOnly` compact and checking optional field types/lengths directly without deeply nested helper calls or brittle regexes).
     - Safe URL prefixes (`http://` or `https://`) on social links, bounded arrays (`carouselBookIds <= 10`, `homeCategoryOrder <= 25`, `footerNavLinks <= 10`, `footerColumns <= 4`), and valid enum/numeric bounds (`heroStyle`, `heroScrim`, `heroExploreAction`, `homeNewsletterPosition`, `termsVersion 1..10000`, `termsContent <= 15000`).
     - Cross-check the new validator against the live `settings/storefront` document fields before deploying so **Save Category Order** and **Save All Changes** never fail.

2. **Permanently lock delivered and cancelled orders (`/orders/{orderId}`)**:
   - Remove the `|| isAdmin()` override on terminal order statuses so once an order reaches `delivered` or `cancelled`, its status can never be modified again.
   - Tighten `isValidOrder`: enforce `isSafeImageUri(data.items[0].image)`, require `customerEmail == request.auth.token.email` on order creation so signed-in users cannot submit orders under someone else's email, and ensure `subtotal >= items[0].unitPrice`.

3. **Tighter input, URL, and media validation across remaining collections**:
   - Tighten `isSafeHttpUrl` to disallow embedded whitespace and ensure `isSafeImageUri` safely handles both external URLs and existing `plate://` / `/media/` paths without breaking live catalog records.
   - In `isValidMediaAsset`, ensure `fileName` cannot contain path separators or traversal characters (`/` or `..`) and verify `byteSize` stays bounded against `dataBase64.size()`.
   - In `isValidUserAccount`, add a basic email format guard while keeping `uid`, `email`, `role`, and `createdAt` immutable and `termsAcceptedVersion` monotonic.
   - Optimize evaluation order so lightweight static checks (`isValidId`, `isValid*`) run before `exists()` admin lookups where appropriate.

4. **Keep specs and adversarial tests in sync**:
   - Update `security_spec.md`, `firestore.rules.test.ts`, and `firebase-blueprint.json` to document the locked terminal order state, compact storefront validator, and new adversarial test cases.
   - Run `npx eslint firestore.rules` until exit `0`, then deploy via `DeployRules`.

---

## 2. Server & Deployment Security Hardening

1. **Harden `server.ts` request origin and security headers**:
   - Validate `getRequestOrigin(req)` so `canonicalUrl`, `og:url`, `og:image`, and JSON-LD URLs use a configured origin (`VITE_CANONICAL_ORIGIN` / `APP_URL`) when set, or strictly validate the protocol (`http`/`https`) and host format rather than blindly trusting forwarded headers.
   - Add a `Content-Security-Policy` header in `server.ts` compatible with Firebase Auth, Google Fonts, Google Tag Manager (`GTM-5FTGGN96`), and the preview iframe (no frame-blocking header that would break the embedded preview).
   - Move the inline GTM initialization snippet cleanly to a static script under `public/` so CSP stays cleaner (while preserving SSR stripping of GTM on `/admin`).
   - Update `vercel.json` CSP so it includes `https://www.googletagmanager.com` and `https://*.google-analytics.com` (preventing GTM from being blocked on Vercel deployments).
   - Replace dynamic `new RegExp(...)` calls in `applySsrGtmBlocks` with plain string slicing.

2. **Harden `/media/:mediaId` serving (`server.ts` & `server/firestoreRest.ts`)**:
   - Cap decoded image buffer size at `690 KB` before writing the HTTP response.
   - Verify binary magic bytes match the declared `contentType` (`image/jpeg`, `image/png`, `image/webp`, `image/gif`, `image/avif`) so mismatched or non-image payloads cannot be served under an image MIME type.
   - Add `Cross-Origin-Resource-Policy: same-origin` alongside `X-Content-Type-Options: nosniff`.

---

## 3. Client Application Code Hardening

1. **Tighten social link sanitization (`src/utils/socialLinks.ts`)**:
   - Route `getActiveSocialLinks` URLs through `sanitizeExternalHttpUrl` instead of a bare `/^https?:\/\//i` regex check so control characters and malformed URLs are filtered consistently across the app.

2. **Consistent sanitization during starter seeding (`src/services/firestoreService.ts`)**:
   - Pass image and retailer URLs through `sanitizeImageUrl` / `sanitizeExternalHttpUrl` inside `seedStarterCatalogToFirestore` and `seedStarterNewsToFirestore` so seeded records match the same validation rules as admin forms.

3. **Keep core flows and existing fixes intact**:
   - Preserve SSR book navigation (`<a href="/books/{slug}">` + `@type: "Book"` JSON-LD), GTM `GTM-5FTGGN96` (stripped on `/admin`), the dedicated **Save Category Order** action and diagnostics, and the `/books` **Language** filter.

---

## 4. Verification & Security Safeguards

- **Verified access boundaries**: Admin writes require a verified Google sign-in matching the bootstrapped admin emails or an `/admins/{uid}` record, while public visitors can only read active books, published news, and storefront settings.
- **Safer browser and server handling**: Strict URL and image checks, verified image file headers on `/media/*`, and aligned security headers protect readers without breaking Google Sign-In, embedded previews, or GTM analytics.
- **Permanent order audit trail**: Delivered and cancelled orders are locked in Firestore rules so their status cannot be altered after completion or cancellation.

After applying all edits, I will:
1. Run `npx eslint firestore.rules` (must pass with zero errors) and deploy rules with `DeployRules`.
2. Verify `compile_applet`, `lint_applet`, and `restart_dev_server`.
3. Confirm via live `curl` checks that SSR routes (`/` and `/books/scaling-yourself`), `/books` language filter, `/admin` GTM stripping, new security headers, `/media/*` validation, and unauthenticated Firestore rule denials all behave as expected.
4. Add a plain-language `# Security Summary` and `## PoC Verification` section to `walkthrough.md`.
