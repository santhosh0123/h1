# Security Summary

**Reviewed Files**: 26
**Issues Resolved**: 8

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Relaxed Storefront Settings Rule | `firestore.rules` | 131–286, 410–419 | `settings/storefront` only checked `isAdmin()`, `updatedAt == request.time`, and `keys().size() <= 80`, while legacy unused validator helpers stayed in the file. | High | Fixed | Removed unused helpers and replaced the rule with compact split checks (`isValidStorefrontCore` + `isValidStorefrontContent`) enforcing exact allowed keys (`<= 60`), required fields, typed bounds, email format, safe URLs, and safe footer targets without brittle nested wrapper calls. |
| Mutable Terminal Order Statuses | `firestore.rules` | 497–504 | An `|| isAdmin()` bypass allowed orders already marked `delivered` or `cancelled` to be edited again. | Medium | Fixed | Removed the override so `delivered` and `cancelled` orders are permanently locked against further status updates. |
| Order Email, Image & Media Asset Validation | `firestore.rules` | 47–74, 329–383, 491–496 | Orders did not verify `customerEmail` against the signed-in token email, safe item image URIs, or `subtotal >= unitPrice`; `media` uploads lacked filename traversal checks and `byteSize <= dataBase64.size()`; URL helpers allowed embedded whitespace. | Medium | Fixed | Enforced `customerEmail.lower() == request.auth.token.email.lower()`, `isSafeImageUri` on order item images, `subtotal >= unitPrice`, whitespace-free URL/image checks, email format checks on `users`/`orders`/`admins`, and filename traversal + size consistency guards on `media`. |
| Missing Server CSP & Unvalidated Request Origin | `server.ts`, `index.html`, `public/gtm-init.js`, `vercel.json` | 38–120, 30–35 | `server.ts` did not send a `Content-Security-Policy` header and blindly trusted `host`/`x-forwarded-proto` when building canonical/OG/JSON-LD origins; `vercel.json` CSP blocked GTM/Analytics; inline GTM head script weakened script policy. | Medium | Fixed | Added CSP in `server.ts` (allowing GTM, Firebase Auth, Google Fonts, and preview iframe), externalized GTM initialization to `public/gtm-init.js` (still stripped on `/admin`), updated `vercel.json` CSP for GTM/Analytics, replaced dynamic `RegExp` marker stripping with string slicing, and validated request origin against `VITE_CANONICAL_ORIGIN`/`APP_URL` or strict protocol/host format. |
| Unverified Decoded Media Responses | `server/firestoreRest.ts`, `server.ts` | 261–320, 235–240 | `/media/:mediaId` decoded base64 without enforcing a decoded byte ceiling or verifying image magic bytes, and omitted `Cross-Origin-Resource-Policy`. | Medium | Fixed | Enforced a `690 KB` decoded buffer cap, verified binary magic bytes for JPEG/PNG/WebP/GIF/AVIF against `contentType`, and set `Cross-Origin-Resource-Policy: same-origin`. |
| Inconsistent Client Link & Seed Sanitization | `src/utils/socialLinks.ts`, `src/services/firestoreService.ts` | 120–129, 1341–1370, 1522–1528 | `getActiveSocialLinks` only checked `/^https?:\/\//i`, and starter catalog/news seeding skipped `sanitizeImageUrl` / `sanitizeExternalHttpUrl`. | Low | Fixed | Routed social links through `sanitizeExternalHttpUrl` and sanitized image and retailer URLs inside `seedStarterCatalogToFirestore` and `seedStarterNewsToFirestore`. |
| Homepage Schema Shown on Static/Zip Book Pages | `scripts/prerender.mjs`, `src/entry-server.tsx`, `server.ts`, `package.json` | 1–180, 27–52, 180–188, 8 | Downloaded `.zip` / static builds only produced a single `dist/index.html` containing the homepage `Organization` schema, causing book URLs on static hosts to report the homepage schema instead of `Book` schema. | Medium | Fixed | Added build-time static prerendering (`scripts/prerender.mjs`) to `npm run build` that generates `dist/books/<slug>/index.html` with `@type: "Book"` JSON-LD, OpenGraph/Twitter tags, canonical URLs, GTM-stripped `dist/admin/index.html`, and `dist/sitemap.xml`, while preserving `dist-ssr/template.html` for dynamic Node SSR. |
| Previous Hardening Fixes Retained | `src/utils/urlSanitizer.ts`, `src/lib/firebase.ts`, `src/App.tsx` | — | Earlier rounds locked SVG uploads out, added centralized URL/email sanitization, gated new non-admin profiles behind Terms acceptance, and upgraded `firebase` (`bun audit`: 0 vulnerabilities across 443 packages). | Medium | Fixed | Verified intact across the full codebase scan. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Admin Authorization & RBAC | `firestore.rules` | Requires `email_verified == true` and either the bootstrapped admin emails (`kevin.santhosh@gmail.com`, `thomas.santhosh@gmail.com`) or an `/admins/{uid}` record. Static checks run before `exists()` lookups. |
| HTML & Markdown Rendering | `src/components/MarkdownRenderer.tsx`, `src/components/BookImage.tsx` | Pure React JSX rendering with zero `dangerouslySetInnerHTML`, `innerHTML`, or `eval`. |
| Cross-User PII Isolation | `firestore.rules` | `/users/{userId}` and `/orders/{orderId}` restrict reads to the owning verified user or verified admins; collection listings never delegate security to the client. |
| Dependencies | `package.json`, `bun.lock` | `bun audit` checked 443 packages and reported 0 vulnerabilities. |
| Analytics & Admin Isolation | `server.ts`, `scripts/prerender.mjs`, `src/utils/analytics.ts` | GTM (`GTM-5FTGGN96`) loads via `/gtm-init.js` on public routes and is stripped completely on `/admin`. |

---

## PoC Verification

### Relaxed Storefront Settings & Shadow Field Write
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Database Schema Validation |
| Impact | High |
| Affected File | `firestore.rules:131-265, 386-395` |
| Test Scenario | Direct Firestore `PATCH` to `settings/storefront` unauthenticated, or an admin write adding an unexpected key `shadowAdmin: true` or footer target `//evil.example` |

#### How It Was Fixed
Replaced the size-only rule with compact `isValidStorefrontCore` + `isValidStorefrontContent` checks enforcing exact allowed keys (`<= 60`), required fields, typed bounds, email format, safe URLs, and safe footer targets while keeping verified admin saves working cleanly on all 60 live keys.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unauthenticated `PATCH` hits `match /settings/{settingId}` | Rejected with HTTP `403` (verified live) |
| 2 | Shadow key `shadowAdmin: true` fails `data.keys().hasOnly([...])` in `isValidStorefrontSettings` | Denied before persistence |
| 3 | Footer target `//evil.example` fails `isSafeFooterTarget` | **Handled Safely** |

#### Conclusion
**Fix Verified** — Unauthenticated writes are blocked live (HTTP `403`), and shadow fields or unsafe targets are rejected by the deployed rules.

---

### Terminal Order Status Tampering
#### Summary
| Field | Value |
|---|---|
| Issue Type | Mutable Final Order State |
| Impact | Medium |
| Affected File | `firestore.rules:474-482` |
| Test Scenario | An admin attempts to update an order whose existing `status` is `'delivered'` back to `'confirmed'` |

#### How It Was Fixed
Removed the `|| isAdmin()` override from the terminal state check on `/orders/{orderId}`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Update request reaches `allow update` on `/orders/{orderId}` | Enters rule check |
| 2 | `existing().status != 'delivered' && existing().status != 'cancelled'` evaluates to `false` | Rule rejects write |
| 3 | Order history remains permanently unchanged | **Handled Safely** |

#### Conclusion
**Fix Verified** — Delivered and cancelled orders cannot be altered after completion or cancellation.

---

### Spoofed Media Payload Under Image MIME Type
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unverified Binary Media Serving |
| Impact | Medium |
| Affected File | `server/firestoreRest.ts:261-320`, `server.ts:235-240` |
| Test Scenario | Requesting `/media/bad..id` or a Firestore media doc claiming `contentType: "image/png"` with non-PNG bytes or size exceeding `690 KB` |

#### How It Was Fixed
Added strict ID validation (`400`), decoded byte cap (`690 KB`), image magic-byte signature verification per MIME type, `X-Content-Type-Options: nosniff`, and `Cross-Origin-Resource-Policy: same-origin`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `GET /media/bad..id` hits Express route validation | Returns HTTP `400` (verified live) |
| 2 | Mismatched bytes fail `matchesImageMagicBytes(contentType, buffer)` in `server/firestoreRest.ts` | Returns `null` (`404` instead of serving spoofed content) |
| 3 | Oversized payloads exceeding `690000` bytes are rejected before response write | **Handled Safely** |

#### Conclusion
**Fix Verified** — Invalid media IDs return `400` and non-image or oversized payloads cannot be served as images.

---

### Homepage Schema Returned for Static Book URLs
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Per-Route Static Schema Markup |
| Impact | Medium |
| Affected File | `scripts/prerender.mjs`, `src/entry-server.tsx:27-52`, `package.json:8` |
| Test Scenario | Inspecting built `dist/books/scaling-yourself/index.html`, `dist/books/gods-beloved-daughter-mary/index.html`, and `dist/books/daivathintee-priyaputhri-mariam/index.html` from a static build |

#### How It Was Fixed
Added `scripts/prerender.mjs` to `npm run build` so every active book gets its own pre-rendered HTML file with `@type: "Book"` JSON-LD, `og:type="book"`, canonical URL, and `dist/sitemap.xml`, while backing up the clean SSR template at `dist-ssr/template.html` for Node SSR.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `npm run build` runs `vite build`, `vite build --ssr`, then `node scripts/prerender.mjs` | All book routes discovered via `listBookRoutes` |
| 2 | Each book route writes `dist/books/<slug>/index.html` with book-specific `<script id="h1-seo-jsonld">` | Confirmed `@type: "Book"` on all 3 live books |
| 3 | `dist/admin/index.html` strips GTM markers | Confirmed GTM absent on `/admin` |

#### Conclusion
**Fix Verified** — Static builds (including downloaded `.zip` deployments) now ship `@type: "Book"` schema directly inside each book page's HTML.
