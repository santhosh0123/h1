# Security Hardening & New-User Terms & Conditions Plan

Perform a comprehensive security review and hardening pass across database access rules, link and image URL sanitization, browser security headers, and installed packages, while introducing Admin-editable Terms & Conditions with a public `/terms` page and a post-Google-sign-in acceptance flow that automatically exempts administrators.

---

## User Review & Critical Decisions

> [!IMPORTANT] All three core preferences were confirmed in clarification and govern the design below.

- **Confirmed Acceptance Flow**: Prompt new non-admin users to accept Terms & Conditions immediately after signing in with Google; verified Admin accounts bypass this prompt automatically.
- **Confirmed Terms Management**: Provide an editable Terms & Conditions editor in the Admin Panel paired with a dedicated public `/terms` page and versioned consent tracking.
- **Confirmed Audit Scope**: Execute a full security review covering database security rules, user inputs and URLs, HTTP browser security headers, and package dependencies, documented with concrete verification traces.

---

## 1. Overview & Core Concept

- **What It Does**:
  - Protects the entire h1 Publishing platform against unauthorized reads/writes, injected links or scripts, open redirects, unsafe uploads, and missing browser security protections.
  - Adds a complete, legally structured Terms & Conditions lifecycle: editors author and version the Terms in Markdown from the Admin desk, readers can inspect them anytime at `/terms`, and new non-admin users must accept the active version immediately after Google sign-in before activating their reader account.
- **Target Audience / Persona**:
  - **New & Returning Readers**: Presented with a clear, distraction-free Terms acceptance modal right after Google sign-in (with one-click decline/sign-out) and permanent access to `/terms`.
  - **Press Administrators**: Exempt from the acceptance gate so administrative access is never interrupted; empowered to publish Terms updates and optionally bump the version when re-acceptance is required.
- **Key Value**: Combines verified end-to-end security posture with clean, editorial-grade legal consent management tailored to h1 Publishing.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **New Non-Admin Google Sign-In & Terms Gate**:
   - Visitor clicks **Continue with Google** on the Account page and completes Google sign-in.
   - The app checks account verification, administrator status, and active storefront settings before showing any consent prompt.
   - **If Admin**: Sign-in completes immediately with zero Terms interruption.
   - **If Non-Admin & Terms Acceptance Needed**: An editorial modal opens immediately showing the Terms title, effective date, version number, and full scrollable Terms body rendered cleanly in Markdown.
   - Reader checks **"I have read and agree to the Terms & Conditions"** and clicks **"Accept & Continue"** to create/update their profile with timestamped consent (`termsAccepted`, `termsAcceptedVersion`, `termsAcceptedAt`).
   - Clicking **"Decline & Sign Out"** ends the session cleanly without persisting an active profile.
2. **Public `/terms` Page & Footer Access**:
   - Accessible anytime via `/terms` or the customizable Footer navigation links (`Terms & Conditions`).
   - Displays the editorial document header (`h1publishing.com/terms`), version & effective date metadata, and full Markdown typography.
   - Signed-in administrators see an **"Edit Terms in Admin"** shortcut button in the header.
3. **Admin Terms & Conditions Editor**:
   - Dedicated **Terms** tab in the Admin workspace alongside existing Catalog, Home Page, Footer, News, Users, and Settings tabs.
   - Controls include toggles for **Show Public `/terms` Page** and **Require Acceptance for New Non-Admin Users**, fields for **Page Title**, **Effective Date**, and **Current Version** (plus a **"Bump Version (Require Re-Acceptance)"** button), and a **Write / Split / Preview** Markdown editor.
   - Saved directly through the unified **Save All Changes** button at the top of the Admin workspace.

### Visual Identity & Theme

- **Aesthetic Direction**: Calm archival literary press—matching h1 Publishing's tactile paper workspace without pop-up spam, loud banners, or harsh dark-pattern checkboxes.
- **Color Palette & Mood**: Preserves existing theme tokens (`#FAFAF8` paper background, `#FFFFFF` workspace cards, `#F3F1EC` warm surface panels, `#E5E1D8` hairline borders, `#161615` charcoal ink, `#B83B28` terracotta accents).
- **Typography & Hierarchy**: `Fraunces` serif headings on `/terms` and the consent modal header, `Plus Jakarta Sans` readable body copy (`15px–16px`, generous line height), and `JetBrains Mono` / tabular figures for version tags and effective dates.
- **Component Styling & Layout**: Single-elevation modal container with keyboard Escape/accessible focus handling (while keeping non-admin consent explicit via **Accept & Continue** or **Decline & Sign Out**), responsive scrollable prose area on mobile viewports, and zero badge clutter.

### Interactive Feedback & Motion

- Smooth loading guard while verifying admin role before deciding whether to show the consent dialog (preventing brief modal flashes for administrators).
- Disabled **Accept & Continue** state until the consent checkbox is checked, inline saving feedback, and clean session sign-out if declined.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Verify Admin Status Before Persisting New Reader Profiles & Before Showing Terms**
  - *Chosen Approach*: Resolve admin role checks first on sign-in. For non-admin users who have not yet accepted the current Terms version, hold off creating or activating their reader profile record until they explicitly click **Accept & Continue**, then persist their profile alongside consent metadata.
  - *Why*: Prevents unaccepted accounts from silently persisting to the database if a user clicks **Decline & Sign Out**, while guaranteeing admins never see a false Terms flash.
  - *Alternatives Considered*: Creating the profile immediately with `termsAccepted: false` (leaves orphaned records when users decline).

- **Decision 2: Versioned Terms Consent With Admin-Controlled Re-Acceptance**
  - *Chosen Approach*: Store an integer `termsVersion` on storefront settings and `termsAcceptedVersion` + server timestamp `termsAcceptedAt` on user records. Edits for typos keep the same version; major legal updates can increment the version with one click.
  - *Why*: Lets editors correct minor formatting without forcing every reader to re-accept, while providing strict re-consent enforcement when material terms change.
  - *Alternatives Considered*: Requiring re-consent on every character edit (too disruptive) or one-time boolean-only acceptance (cannot re-prompt after major policy changes).

- **Decision 3: Unified Strict URL & Markdown Sanitization Across All Public & Admin Inputs**
  - *Chosen Approach*: Centralize URL and image-source validation to allow only safe `https://`, `http://`, single-slash internal paths (blocking protocol-relative redirects), `mailto:` only on explicit contact/anchor links (never image tags), and built-in book plate URIs where appropriate.
  - *Why*: Eliminates script-scheme injection, malformed `mailto:` image tags, and open-redirect paths across book heroes, news posts, buying links, footer links, and SEO metadata without breaking existing catalog entries.
  - *Alternatives Considered*: Stripping links only on form submit (insufficient if older database documents are rendered).

- **Decision 4: Iframe-Compatible Production HTTP Security Headers & Transitive Package Hygiene**
  - *Chosen Approach*: Configure production browser headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, and a tailored `Content-Security-Policy` allowing Firebase Auth/Firestore/Storage and Google Fonts) while omitting restrictive frame-blocking headers that would break embedded preview contexts. Upgrade the Firebase SDK to the latest patch release and re-audit packages.
  - *Why*: Hardens production deployments against MIME sniffing, script injection, and referrer leaks while keeping authentication popups and preview embeds fully functional.
  - *Alternatives Considered*: Generic restrictive framing headers (breaks embedded preview windows and some OAuth flows).

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Hierarchy

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                        Application Shell & Auth Gate                    │
├─────────────────────────────────────────────────────────────────────────┤
│  Google Sign-In -> Verify Email & Check Admin Status                    │
│     ├─ Is Admin? ──► Bypass Terms Gate ──► Full Catalog & Admin Desk    │
│     └─ Non-Admin? ──► Check Storefront Terms & User Accepted Version    │
│           ├─ Accepted Current Version ──► Normal Reader Session         │
│           └─ Pending / Outdated Version ──► Terms Acceptance Modal      │
│                 ├─ [Accept & Continue] ──► Save Profile + Consent Stamp │
│                 └─ [Decline & Sign Out] ─► Sign Out & Clear Session     │
├─────────────────────────────────────────────────────────────────────────┤
│  Public Routes & Sanitized Render Pipeline                              │
│     ├─ /terms ──► Public Terms Page (Markdown + Admin Edit Shortcut)    │
│     ├─ Catalog / Book Hero / News / Footer ──► Strict URL Sanitizer     │
│     └─ Admin Desk (Terms Tab) ──► Title, Version, Toggles, Markdown     │
├─────────────────────────────────────────────────────────────────────────┤
│  Security Hardening Layer                                               │
│     ├─ Database Rules: Auth, Email-Verified, Consent Fields, Key Bounds │
│     ├─ Upload Guard: Allowed Image Types, Extension & Size Validation   │
│     ├─ Browser Headers: CSP, HSTS, Nosniff, Referrer & Permissions      │
│     └─ Verification Report: Security Summary + PoC Traces               │
└─────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State Strategy

- **Storefront Settings (Terms Configuration)**:
  - Extends site settings with `termsEnabled` (boolean), `termsRequiredForNewUsers` (boolean), `termsTitle` (string), `termsContent` (Markdown string up to 15,000 characters, seeded with clear built-in h1 Publishing legal terms), `termsVersion` (integer starting at 1), and `termsUpdatedDate` (string).
- **Reader Account Records**:
  - Extends user documents with `termsAccepted` (boolean), `termsAcceptedVersion` (integer), and `termsAcceptedAt` (server timestamp), validated against strict database rules so roles remain fixed (`customer`), email must match the verified Google account token, and timestamps use server time.
- **Security Hardening Safeguards**:
  - *Database Rules*: Enforce strict key allowlists, verified email tokens, immutable creation fields, bounded list item checks for order line items and retailer links, and protected Terms consent fields alongside existing catalog, news, and admin isolation.
  - *Input, Upload & Render Sanitization*: Enforce safe URL protocols on every product image, hero artwork slot, news cover, Markdown link/image, retailer button, footer link, and SEO meta URL; enforce safe image MIME types and extensions on storage uploads; and keep sensitive internal error context sanitized in public error views.
  - *Headers, Packages & Verification*: Apply production security headers, upgrade outdated Firebase client packages, validate rules and build health, and produce a clear Security Summary and step-by-step verification walkthrough confirming all fixes.

### Interactive Component & State Mapping

- **Terms Modal State**: Synchronized cleanly with auth state, admin check, and storefront settings; displays inline save/error feedback and blocks dismissive shortcuts so consent is explicit while **Decline & Sign Out** remains always accessible.
- **Admin Terms Editor**: Integrated directly into Admin storefront state with dirty-state detection tied to **Save All Changes**, live Markdown preview, and one-click version bumping.
- **Footer & Routing Integration**: Adds `/terms` route parsing, SEO document titles, and a default **Terms & Conditions** link in the customizable footer navigation so readers always have clear legal access.
