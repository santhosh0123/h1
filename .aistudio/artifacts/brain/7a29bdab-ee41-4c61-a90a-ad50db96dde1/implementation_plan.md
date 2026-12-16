# Google Tag Manager & Analytics Integration (`GTM-5FTGGN96`)

Integrate Google Tag Manager (`GTM-5FTGGN96`) across the public editorial storefront with standard GTM container bootstrapping, `window.dataLayer` + `gtag` support, automatic single-page navigation and book engagement tracking, and automatic suppression on administrative pages.

---

## User Review & Critical Decisions

> [!IMPORTANT] All three integration choices from your setup preferences are locked in below. Review and click **Proceed** to begin implementation.

- **Confirmed Decision 1 — Standard GTM Container + `gtag` Compatibility**: Install the official asynchronous Google Tag Manager loader (`gtm.js?id=GTM-5FTGGN96`) in the document head alongside the `<noscript>` fallback iframe in the body, while initializing `window.dataLayer` and the `gtag()` helper (`gtag('js', new Date())`) so both GTM container tags and `gtag`-style events work seamlessly.
- **Confirmed Decision 2 — Initial Load + SPA Route & Book Click Tracking**: Track initial page loads and automatically push structured `page_view` and `select_book` analytics events into `window.dataLayer` whenever visitors switch views, open a book, browse an author dossier, or navigate browser history without a full reload.
- **Confirmed Decision 3 — Public Storefront Only (Admin Excluded)**: Skip injecting GTM container scripts and withhold client analytics pushes whenever the user is viewing the Admin portal so internal editorial management never pollutes reader traffic metrics.

---

## 1. Overview & Core Concept

- **What It Does**: Connects `h1publishing.com` to Google Tag Manager container `GTM-5FTGGN96`, enabling Google Analytics (GA4) measurement and tag firing from inside GTM for both server-rendered page arrivals and client-side SPA browsing.
- **Target Audience / Persona**: Publishing editors and marketing leads reviewing reader traffic, top-performing book pages, and author discovery flows inside Google Analytics and Tag Manager.
- **Key Value**: Eliminates double-counting or blind spots common in hybrid SSR + SPA sites—every book click, category browse, and article view records clean, accurate titles and canonical paths while internal Admin workflows stay invisible to analytics.

---

## 2. User Experience & Visual Design

Because analytics runs silently in the background, the visual appearance, typography, editorial parchment palette (`#FAFAF8` / `#161615`), and layout rhythm of the storefront remain completely unchanged.

- **Key Visitor & Editorial Flows**:
  1. **First Public Visit (SSR HTML)**: Visitor loads `/`, `/books`, `/books/<slug>`, `/news`, `/contact`, or `/about`. The server delivers HTML containing the GTM container bootstrap in `<head>` and `<noscript>` fallback at the top of `<body>`. No GTM banners or status indicators appear in the UI.
  2. **In-App Navigation & Book Clicks (SPA)**: When a visitor clicks a featured hero slide CTA, a category shelf cover, an index card, or an author link, the app updates the URL and document title first, waits until the view settles cleanly, and dispatches a deduplicated `page_view` (plus `select_book` metadata when clicking a book cover) to `window.dataLayer`.
  3. **Admin Portal Isolation**: Opening `/admin` omits GTM scripts on server-rendered responses and suppresses analytics event pushes during client-side transitions into the Admin tab, preventing staff edits or previews from inflating pageviews.
- **Interactive Feedback & Clean UI**: Zero telemetry overlays, debug widgets, or cookie/status chrome clutter the reading experience.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Standard GTM Bootstrap Over Raw `gtm.js` + `gtag`-Only Snippet**
  - *Chosen Approach*: Use Google Tag Manager's standard `gtm.start` IIFE bootstrap + `ns.html` `<noscript>` tag alongside `window.dataLayer` and `window.gtag` initialization.
  - *Why*: `GTM-5FTGGN96` is a Tag Manager container ID (`GTM-*`), not a GA4 measurement ID (`G-*`). Standard `gtm.start` guarantees GTM's `gtm.js` trigger fires reliably on initial load, while exposing `window.gtag` still satisfies any downstream `gtag()` calls.
  - *Alternatives Considered*: Loading bare `<script async src=".../gtm.js?id=GTM-5FTGGN96">` alone without `gtm.start` leaves GTM preview/debug mode and `Container Loaded` triggers uninitialized in many GTM setups.

- **Decision 2 — Route-Level Deduplication After SEO Title Sync**
  - *Chosen Approach*: Fire initial GTM `gtm.js` container load once for initial SSR, then emit custom `page_view` pushes strictly on client-side URL/view transitions *after* document `<title>` updates to the final book or page title (skipping duplicate initial mount firing so Page Load #1 isn't counted twice).
  - *Why*: Ensures every GA4 / GTM History & Custom Event report shows accurate book titles rather than the previous route's title, and avoids 2x pageview inflation on landing.
  - *Alternatives Considered*: Relying solely on GTM's built-in History Change listener often captures stale `document.title` values before React commits the new route's title.

- **Decision 3 — Server + Client Admin Exclusion**
  - *Chosen Approach*: Strip or skip GTM markers during SSR whenever the request path resolves to `/admin`, and short-circuit client analytics helpers when the active view or URL path is `/admin`.
  - *Why*: Prevents administrator previewing, book editing, and carousel curation from distorting reader analytics, while still allowing public pages to track if an admin navigates back to the live site (after initial mount check cleanly handles client-loaded public navigation if needed).
  - *Alternatives Considered*: Filtering admin traffic strictly inside GTM regex rules is brittle if an editor tests from changing IPs.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Event Flow Diagram**:

```
┌──────────────────────────────────────────────────────────────────────┐
│                       SSR HTML Response Pipeline                     │
│                                                                      │
│   Request Path (/admin vs Public)                                    │
│        │                                                             │
│        ├──► Public Route ──► Inject GTM Head Script + <noscript>     │
│        │                     (GTM-5FTGGN96 + dataLayer + gtag init)  │
│        │                                                             │
│        └──► /admin Route ──► Strip GTM Injection Points Completely   │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ Hydrates Browser
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                      Client Storefront & Analytics                   │
│                                                                      │
│   Book Click / Navigation ──► Update URL + Apply Route SEO Title     │
│                                      │                               │
│                                      ▼                               │
│                            Analytics Dispatcher                      │
│                             ├─ If active view == 'admin' ──► Ignore  │
│                             ├─ If GTM not yet loaded (visitor left   │
│                             │  /admin to public) ──► Inject GTM once │
│                             └─ Push clean event to window.dataLayer: │
│                                • 'select_book' (id, title, category) │
│                                • 'page_view' (path, title, view)     │
└──────────────────────────────────────────────────────────────────────┘
```

- **Analytics Data Payloads**:
  - **`page_view` (SPA navigation)**: `{ event: 'page_view', page_path, page_location, page_title, page_type, book_id?, book_category? }` — emitted strictly once per distinct route transition (never duplicated on initial load or re-renders).
  - **`select_book` (Book click interaction)**: `{ event: 'select_book', item_id, item_name, item_category, author_name, source_surface? }` — pushed whenever a reader clicks a book from the hero carousel, category shelves, search index, author bibliography, or related publications.

- **Interactive Component & State Mapping**:
  - **Initial Load Handler**: Reads the current normalized pathname (`window.location.pathname`); records it as the baseline loaded path so the mount SEO effect does not emit a redundant `page_view`.
  - **Book Selection Handler**: Immediately dispatches `select_book` with book ID, title, author, and category before transitioning into the Book Details view, followed by a single post-SEO `page_view` once `/books/<slug>` and the synced title are committed.
  - **Navigation & Browser Back/Forward Handlers**: Switching views or navigating via browser history updates state and triggers a single deduplicated `page_view` push whenever the effective path changes to any non-admin route.
  - **Late-Bootstrap Guard**: If a session starts directly on `/admin` (where SSR withheld GTM) and the user subsequently clicks **View Live Storefront**, a client helper dynamically boots the `GTM-5FTGGN96` head script once on transition to the public route so storefront browsing after Admin login is still measured cleanly.
