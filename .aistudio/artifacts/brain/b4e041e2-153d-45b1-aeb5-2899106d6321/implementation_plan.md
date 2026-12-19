# Dedicated Homepage Category Order Saving & Permission Diagnostics

Fixes the persistent `Missing or insufficient permissions` error when reordering homepage categories in Admin by isolating category order updates into a dedicated one-click save action backed by targeted field updates, live token refresh, and pre-flight rule diagnostics.

## User Review & Critical Decisions

> [!IMPORTANT]
> The plan reflects your confirmed choices from our clarification step. Please review and approve to proceed with implementation.

- **Confirmed Decision 1 (Observed Failure)**: Refreshing the Admin tab still produces `Missing or insufficient permissions` when saving Homepage Category Order via the shared settings save flow.
- **Confirmed Decision 2 (Dedicated Save Action)**: Provide a dedicated **Save Category Order** button directly inside the Homepage Category Order section so reordering shelves never gets blocked by unrelated fields in other Admin tabs.
- **Confirmed Decision 3 (Built-In Diagnostics)**: Add pre-flight field validation, Auth ID token verification/refresh diagnostics, and clear field-level error reporting so any rejected field or rule mismatch is immediately identified instead of surfacing an opaque permission error.

---

## 1. Overview & Core Concept

- **What It Does**:
  - Adds a dedicated **Save Category Order** action inside the Homepage Category Order card that persists only `homeCategoryOrder` and `updatedAt` via a targeted partial document update when the storefront document already exists (falling back to full initialization only if the document does not exist yet).
  - Hardens storefront settings writes with an explicit Auth ID token refresh and client-side pre-flight check matching every Firestore security rule constraint, surfacing the exact offending field or Auth claim state if anything fails.
  - Verifies and hardens the Firestore security rules (`settings/storefront` `create` and `update` rules plus admin verification checks), validates them with the Firestore security rules linter, and redeploys them cleanly.
- **Target Audience / Persona**: Verified publishing administrators managing storefront shelf curation in the Admin Portal.
- **Key Value**: Eliminates cross-tab coupling when reordering homepage book shelves and turns opaque Firestore permission errors into actionable, pinpointed feedback.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. Admin opens **Home Carousel** and uses the **Up** / **Down** controls to arrange homepage book categories.
  2. An amber unsaved-order indicator highlights the **Save Category Order** button directly inside the Homepage Category Order header alongside **Reset Default**.
  3. Clicking **Save Category Order** runs pre-flight validation, refreshes the Firebase Auth token if needed, saves `homeCategoryOrder` cleanly, refreshes storefront state immediately, and shows a clear confirmation toast (`Homepage category order saved.`).
  4. If a rule or auth issue ever blocks a write, the Admin error banner displays the exact failing field or Auth token claim status (for example, unverified email claim or missing admin record) instead of a generic permission error.
- **Visual Identity & Theme**: Preserves the existing warm editorial paper-and-ink Admin aesthetic (`#FAF8F4` surface, `#161615` ink, `#B83B28` accent for unsaved changes, `Fraunces` headings, crisp bordered cards).
- **Interactive Feedback & Motion**: Dedicated loading state (`Saving Order...`) on the order button, immediate unsaved-state badge feedback, and inline diagnostic alerts with actionable recovery hints.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Targeted Partial Update for Category Order**
  - *Chosen Approach*: Use a dedicated partial update (`homeCategoryOrder` + `updatedAt`) when `settings/storefront` already exists, while keeping the full document write for **Save All Changes** or first-time creation.
  - *Why*: Avoids rewriting 58 unrelated fields (Footer links, Terms Markdown, 9 social channels, retailer templates) when only shelf order changed, preventing any unrelated draft field from blocking category curation.
  - *Alternatives Considered*: Keeping only the monolithic `Save All Changes` full-document overwrite, which couples every Admin settings tab together.
- **Decision 2: Pre-Flight Rule Synchronicity & Token Refresh Diagnostics**
  - *Chosen Approach*: Refresh the Firebase Auth ID token (`getIdToken(true)`) before admin storefront writes, validate outgoing payloads against the exact security rule bounds/regexes client-side before sending, and inspect token claims if Firestore still returns `permission-denied`.
  - *Why*: Pinpoints immediately whether an error stems from an expired/unverified token claim, admin lookup state, or a specific field constraint, while keeping structured Firestore error reporting intact.
  - *Alternatives Considered*: Catching `permission-denied` and displaying the raw JSON string, which leaves administrators guessing which rule rejected the write.

---

## 4. Technical Architecture & Data Strategy

```
┌──────────────────────────────┐
│  Admin Portal: Category Card │
│  [Up/Down] -> draft order    │
│  [Save Category Order]       │
└──────────────┬───────────────┘
               │
               ▼
┌──────────────────────────────┐
│  Pre-Flight & Auth Guard     │
│  1. Verify & refresh ID token│
│  2. Check admin claim state  │
│  3. Validate payload vs rules│
└──────────────┬───────────────┘
               │
       ┌───────┴────────┐
       │ doc exists?    │
       ▼                ▼
┌─────────────┐  ┌──────────────┐
│ Partial     │  │ Full         │
│ updateDoc   │  │ setDoc       │
│ (order +    │  │ (all fields  │
│  updatedAt) │  │  + defaults) │
└──────┬──────┘  └──────┬───────┘
       └───────┬────────┘
               ▼
┌──────────────────────────────┐
│  Firestore Rules             │
│  /settings/storefront        │
│  - isAdmin() verified claim  │
│  - isValidStorefrontSettings │
│  - affectedKeys() on update  │
└──────────────────────────────┘
```

- **Data Model & State**: Persists `homeCategoryOrder: string[]` (max 25 unique category labels, 1–80 chars each) and server `updatedAt` timestamp inside `/settings/storefront`.
- **Interactive Component & State Mapping**:
  - `moveHomeCategory` updates draft `homeCategoryOrder` immediately in Admin state.
  - `saveCategoryOrderOnly` triggers targeted persistence, updates `storefrontSettings` in the root app state so the Home page reflects the new shelf order immediately, and clears the unsaved indicator.
  - `Reset Default` persists `homeCategoryOrder: []` via the same targeted path.
- **Verification & Deployment**: Audit and lint `firestore.rules` with `@firebase/eslint-plugin-security-rules`, verify TypeScript compilation and Vite builds, redeploy Firestore rules to the configured project/database (`prime-builder-jhnbb` / `ai-studio-df0c3def-bfe1-48da-8b3b-71aadfe0b0a8`), and verify live storefront loading.
