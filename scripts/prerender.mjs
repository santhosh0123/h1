import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import '../server/loadEnv.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.resolve(rootDir, 'dist');
const distSsrDir = path.resolve(rootDir, 'dist-ssr');
const templateBackupPath = path.resolve(distSsrDir, 'template.html');

function resolveCanonicalOrigin() {
  const candidate = (
    process.env.VITE_CANONICAL_ORIGIN ||
    process.env.APP_URL ||
    'https://h1publishing.com'
  )
    .trim()
    .replace(/\/+$/, '');
  try {
    if (/^https?:\/\//i.test(candidate)) {
      return new URL(candidate).origin;
    }
  } catch {
    // Fallback below
  }
  return 'https://h1publishing.com';
}

/**
 * Pages built from missing data would go live without any books, so give Firestore a few
 * chances and then fail the build, which leaves the previous deployment in place.
 */
async function loadStorefrontDataForBuild(ssrMod) {
  const attempts = 3;
  for (let attempt = 1; ; attempt += 1) {
    const data = await ssrMod.loadStorefrontData();
    if (ssrMod.isStorefrontDataComplete(data)) return data;
    if (process.env.PRERENDER_ALLOW_OFFLINE === '1') {
      console.warn('Prerendering without complete Firestore data (PRERENDER_ALLOW_OFFLINE=1).');
      return data;
    }
    if (attempt === attempts) {
      throw new Error(
        'Could not load books, news and settings from Firestore. Try again, or set PRERENDER_ALLOW_OFFLINE=1 to build without them.'
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
  }
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function routeToOutputFile(routePath) {
  if (routePath === '/') {
    return path.resolve(distDir, 'index.html');
  }
  const relativeSegments = routePath.replace(/^\/+/, '').split('/').filter(Boolean);
  for (const segment of relativeSegments) {
    if (segment === '.' || segment === '..') {
      throw new Error(`Unsafe prerender path segment: ${segment}`);
    }
  }
  const targetDir = path.resolve(distDir, ...relativeSegments);
  if (!targetDir.startsWith(distDir + path.sep)) {
    throw new Error(`Prerender output escaped dist directory: ${routePath}`);
  }
  return path.resolve(targetDir, 'index.html');
}

async function run() {
  const indexHtmlPath = path.resolve(distDir, 'index.html');
  const ssrEntryPath = path.resolve(distSsrDir, 'entry-server.js');
  if (!fs.existsSync(indexHtmlPath) || !fs.existsSync(ssrEntryPath)) {
    throw new Error('Build outputs missing; run vite build and vite build --ssr first.');
  }

  const baseTemplate = fs.readFileSync(templateBackupPath && fs.existsSync(templateBackupPath) ? templateBackupPath : indexHtmlPath, 'utf-8');
  fs.mkdirSync(distSsrDir, { recursive: true });
  fs.writeFileSync(templateBackupPath, baseTemplate, 'utf-8');

  const ssrMod = await import(pathToFileURL(ssrEntryPath).href);
  const canonicalOrigin = resolveCanonicalOrigin();

  // Fetch storefront + active book data once and reuse across all prerendered routes
  const storefrontData = await loadStorefrontDataForBuild(ssrMod);
  const catalogRoutes = ssrMod.listCatalogRoutes(storefrontData);

  const publicRoutes = [
    '/',
    '/books',
    '/news',
    '/about',
    '/contact',
    '/terms',
    '/privacy',
    ...catalogRoutes.books,
    ...catalogRoutes.authors,
  ];
  const privateRoutes = ['/account', '/admin'];
  // Percent-encoded addresses are left to the live renderer: hosts disagree on how such files are named
  const routesToWrite = [...publicRoutes, ...privateRoutes].filter(
    (routePath) => !routePath.includes('%')
  );

  for (const routePath of routesToWrite) {
    const page = await ssrMod.renderPage(
      routePath,
      canonicalOrigin,
      baseTemplate,
      storefrontData
    );
    const outFile = routeToOutputFile(routePath);
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, page.html, 'utf-8');
  }

  // Generate sitemap.xml for all public routes
  const lastMod = new Date().toISOString().slice(0, 10);
  const sitemapXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...publicRoutes.map(
      (routePath) =>
        `  <url><loc>${escapeXml(canonicalOrigin + routePath)}</loc><lastmod>${lastMod}</lastmod></url>`
    ),
    '</urlset>',
    '',
  ].join('\n');
  fs.writeFileSync(path.resolve(distDir, 'sitemap.xml'), sitemapXml, 'utf-8');

  console.log(
    `Prerendered ${routesToWrite.length} routes (${catalogRoutes.books.length} book pages) for ${canonicalOrigin}`
  );
}

run().catch((err) => {
  console.error('Prerender failed:', err);
  process.exit(1);
});
