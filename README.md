<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/df0c3def-bfe1-48da-8b3b-71aadfe0b0a8

## Run Locally

**Prerequisites:**  Node.js 22.18 or newer


1. Install dependencies:
   `npm install`
2. Run the app:
   `npm run dev`

Settings can go in `.env.local` or `.env` (see `.env.example`). Set `VITE_CANONICAL_ORIGIN` to pin the
address used in canonical links and the sitemap.

## Build and run in production

- `npm run build` builds the site and prerenders every page. It needs to reach Firestore, and stops if it
  cannot, so an outage never publishes a site without books. Set `PRERENDER_ALLOW_OFFLINE=1` to build anyway.
- `npm start` serves the build with the Node server (Node 22.18 or newer).
- On Vercel, `api/ssr.js` serves uploaded images and any page that was not prerendered.

## Checks

- `npm run lint` type-checks the project.
- `npm run test:unit` tests slugs, links, Markdown, SEO and page rendering.
- `npm run test:rules` runs the Firestore security rules in the local emulator. It needs Java 21 and the
  Firebase CLI (`npm install -g firebase-tools@15`; version 16 needs Java 25).
