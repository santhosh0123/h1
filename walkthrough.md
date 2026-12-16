# Security Summary

**Reviewed Files**: 22
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Unsafe URL & Open-Redirect Handling | `src/utils/urlSanitizer.ts`, `src/components/MarkdownRenderer.tsx`, `src/App.tsx` | 4–96, 29–75, 904–935 | Markdown links/images, footer links, contact emails, and image URIs previously lacked centralized control-character, protocol-relative (`//`), and scheme filtering (`mailto:` in `<img>` or unvalidated schemes). | Medium | Fixed | Added `src/utils/urlSanitizer.ts` (`sanitizeImageUrl`, `sanitizeExternalHttpUrl`, `sanitizeHrefTarget`, `sanitizeContactEmail`) and enforced it across `MarkdownRenderer`, `BookImage`, `BookCoverHero`, `buyingLinks`, `seo`, `firestoreService`, `AboutPage`, `AuthorsPage`, and `App`. |
| Unvalidated Image Upload File Types | `src/lib/firebase.ts`, `src/components/AdminPortal.tsx` | 13–43, 1711 | Cover uploads accepted generic `image/*` MIME types, which permitted `image/svg+xml` script-capable uploads into Storage. | Medium | Fixed | Replaced generic `image/*` with a strict raster MIME allowlist (`image/jpeg`, `image/png`, `image/webp`, `image/avif`, `image/gif`), enforced `0 < size <= 10 MB`, and canonicalized extensions. |
| Client-Side Only URI Validation in Database Rules | `firestore.rules` | 38–50, 72, 215, 257 | Product `images`, retailer links, news `coverImage`, social links, and `footerNavLinks` lacked URI scheme enforcement in `firestore.rules`. | Medium | Fixed | Added `isSafeImageUri` and `isSafeHttpUrl` helpers in `firestore.rules` and validated image, retailer, social, and footer target fields server-side. |
| Loose Order Line-Item Shape Validation | `firestore.rules` | 304–313 | Orders validated `items.size() >= 1 && <= 20` without verifying the structure or numeric bounds of order line items. | Medium | Fixed | Enforced required keys (`productId`, `title`, `quantity`, `unitPrice`, `image`), positive integer `quantity` (`1..100`), positive `unitPrice`, and string length caps in `isValidOrder`. |
| Unaccepted User Profile Leak & Terms Bypass | `firestore.rules`, `src/App.tsx`, `src/services/firestoreService.ts` | 383–428, 165–186, 246–374 | Google sign-in auto-created `/users/{uid}` before Terms acceptance, and user update rules did not gate or version-lock Terms acceptance. | Medium | Fixed | Added `skipAutoCreateIfMissing` for non-admin users until Terms acceptance, exempted verified Admins (`isAdmin()`), and split `/users/{userId}` update rules to lock `termsAccepted == true`, `termsAcceptedAt == request.time`, and monotonic `termsAcceptedVersion`. |
| Outdated Transitive Dependency Advisories & Missing Security Headers | `package.json`, `vercel.json`, `src/components/ErrorBoundary.tsx` | —, 6–36, 30–41 | `firebase@^13.4.0` pulled `@grpc/grpc-js@1.9.16` with known advisories, `vercel.json` lacked HTTP security headers, and `ErrorBoundary` rendered raw long error strings. | Medium | Fixed | Upgraded `firebase` to `^13.5.1` (`bun audit`: 0 vulnerabilities), added `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `Cross-Origin-Opener-Policy`, and CSP headers in `vercel.json` (preserving AI Studio iframe embedding), and sanitized caught error messages in `ErrorBoundary`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Admin Authorization & Role Separation | `firestore.rules`, `src/services/firestoreService.ts` | Verified Admin status requires `request.auth.token.email_verified == true` and either an `/admins/{uid}` record or allowlisted admin email; `/users/{userId}` locks `role == 'customer'` and rejects client role escalation. |
| HTML & Markdown Rendering | `src/components/MarkdownRenderer.tsx`, `src/components/BookImage.tsx` | Renders Markdown into React JSX nodes with zero `dangerouslySetInnerHTML`, `innerHTML`, or `eval`; malformed `plate://` segments are safely caught in `safeDecode`. |
| Cross-User PII & Order Isolation | `firestore.rules` | `/users/{userId}` and `/orders/{orderId}` restrict reads to `request.auth.uid == userId` or `isAdmin()`, and listing is restricted cleanly via ownership queries or admin-only access. |
| SEO Canonical Origin & JSON-LD Safety | `src/utils/seo.ts` | Validates `VITE_CANONICAL_ORIGIN` with `new URL(...)`, sanitizes OpenGraph images via `sanitizeImageUrl`, and serializes structured data through `JSON.stringify` into `textContent`. |

---

## PoC Verification

### Unsafe Markdown & Footer URL Injection
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe Link & Image URI Handling |
| Impact | Medium |
| Affected File | `src/utils/urlSanitizer.ts:58`, `src/components/MarkdownRenderer.tsx:29`, `src/App.tsx:904` |
| Test Scenario | Submitting `[Click](//evil.example/phish)`, `[Run](javascript:alert(1))`, or `![x](mailto:user@example.com)` in Markdown or footer links |

#### How It Was Fixed
All Markdown links, Markdown images, and custom footer links pass through `sanitizeHrefTarget` or `sanitizeImageUrl` in `src/utils/urlSanitizer.ts`, which reject control characters, dangerous schemes, protocol-relative URLs starting with `//`, and non-HTTP image schemes.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Adversarial link/image token enters `renderInline` (`src/components/MarkdownRenderer.tsx:29,42`) or footer link rendering (`src/App.tsx:904`). | Input reaches sanitizer |
| 2 | `sanitizeHrefTarget` (`src/utils/urlSanitizer.ts:69-70`) matches `DANGEROUS_SCHEME_RE` for `javascript:` and `trimmed.startsWith('//')` for `//evil.example`, returning `null`. `sanitizeImageUrl` (`src/utils/urlSanitizer.ts:7`) rejects `mailto:`. | Unsafe URL rejected |
| 3 | `MarkdownRenderer` renders plain anchor text without `href` (or omits the invalid `<img>`), and `App.tsx` returns `null` for invalid custom footer links. | **Handled Safely** |

#### Conclusion
**Fix Verified** — Dangerous schemes, protocol-relative redirects, and non-image `mailto:` URIs cannot become clickable `href` targets or `<img>` sources.

---

### Script-Capable SVG Upload to Cover Storage
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unrestricted Image Upload MIME Type |
| Impact | Medium |
| Affected File | `src/lib/firebase.ts:13-29`, `src/components/AdminPortal.tsx:1711` |
| Test Scenario | Selecting or submitting a `File` with `type: "image/svg+xml"` containing embedded `<script>` tags |

#### How It Was Fixed
Restricted file pickers and `uploadBookCoverImage` to an explicit raster-only MIME allowlist (`image/jpeg`, `image/png`, `image/webp`, `image/avif`, `image/gif`) with non-empty file size capped at 10 MB.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | File object enters `uploadBookCoverImage(file)` (`src/lib/firebase.ts:21`). | MIME lookup runs |
| 2 | `ALLOWED_IMAGE_MIME_TYPES['image/svg+xml']` evaluates to `undefined` (`src/lib/firebase.ts:22-24`). | Allowlist check fails |
| 3 | Function throws `'Please choose a valid raster image file...'` before calling `uploadBytes`. | **Handled Safely** |

#### Conclusion
**Fix Verified** — Active SVG or non-raster files are rejected before touching Firebase Storage.

---

### Unaccepted New User Profile Creation & Terms Version Downgrade
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Consent Enforcement & Timestamp/Version Tampering |
| Impact | Medium |
| Affected File | `src/App.tsx:166-180`, `firestore.rules:383-427` |
| Test Scenario | (A) A brand-new non-admin user signs in with Google and clicks **Decline & Sign Out**; (B) A user sends a direct Firestore `update` trying to backdate `termsAcceptedAt` or downgrade `termsAcceptedVersion` from `2` to `1` |

#### How It Was Fixed
`App.tsx` checks `isAdmin` and loads `storefrontSettings` before calling `syncUserAccountFromGoogle` with `skipAutoCreateIfMissing: !adminFlag && termsRequiredForNewUsers`. Only clicking **Accept & Continue** runs `acceptUserTermsAndSyncProfile`, while `firestore.rules` enforces `termsAccepted == true`, `termsAcceptedAt == request.time`, and monotonic `termsAcceptedVersion >= existing().termsAcceptedVersion`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Scenario A: New non-admin signs in; `onAuthStateChanged` (`src/App.tsx:173-176`) calls `syncUserAccountFromGoogle(user, { skipAutoCreateIfMissing: true })`. | Returns `null` without `setDoc` |
| 2 | `TermsAcceptanceModal` opens; user clicks **Decline & Sign Out** (`src/App.tsx:969`), calling `handleSignOut()`. | Session ends with zero `/users/{uid}` write |
| 3 | Scenario B: Direct client write with backdated `termsAcceptedAt` or downgraded `termsAcceptedVersion` hits `/users/{userId}` Action 2 (`firestore.rules:419-420`). | `PERMISSION_DENIED` |

#### Conclusion
**Fix Verified** — Unaccepted non-admin users leave no active `/users/{uid}` profile behind, Admins bypass the Terms gate cleanly, and consent timestamps/versions cannot be forged or downgraded in Firestore.

---

### Client-Side Rule Bypass on Product URIs & Order Line Items
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Server-Side Schema & URI Validation |
| Impact | Medium |
| Affected File | `firestore.rules:38-50,72,304-313` |
| Test Scenario | Sending a direct Firestore `create` on `/products/test` with `images: ["javascript:alert(1)"]` or `/orders/ord-1` with `{ items: [{ productId: "b1", title: "Book", quantity: -5, unitPrice: 10, image: "" }] }` |

#### How It Was Fixed
Added `isSafeImageUri` and `isSafeHttpUrl` to `firestore.rules` for product, news, social, and footer links, and added full line-item schema and numeric range checks (`quantity` `1..100`, `unitPrice > 0`) to `isValidOrder`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Adversarial payload reaches Firestore rule evaluation for `/products/{productId}` or `/orders/{orderId}`. | Enters schema check |
| 2 | `isSafeImageUri(data.images[0])` (`firestore.rules:42,72`) rejects `javascript:alert(1)`, and `isValidOrder` (`firestore.rules:310`) rejects `quantity: -5`. | Validation returns `false` |
| 3 | Firestore rejects the write before persistence. | **Handled Safely** |

#### Conclusion
**Fix Verified** — Direct Firestore API writes bypassing frontend validation are denied by deployed security rules.
