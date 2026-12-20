import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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

function serializeSafeJsonForHtml(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function stripMarkerSection(html, startMarker, endMarker) {
  const startIdx = html.indexOf(startMarker);
  if (startIdx === -1) return html;
  const endIdx = html.indexOf(endMarker, startIdx + startMarker.length);
  if (endIdx === -1) return html;
  return html.slice(0, startIdx) + html.slice(endIdx + endMarker.length);
}

function applyGtmMarkers(html, pathname) {
  const cleanPath = pathname.split(/[?#]/)[0].trim().toLowerCase();
  const isAdminRoute = cleanPath === '/admin' || cleanPath.startsWith('/admin/');
  const headStart = '<!--ssr-gtm-head-start-->';
  const headEnd = '<!--ssr-gtm-head-end-->';
  const bodyStart = '<!--ssr-gtm-body-start-->';
  const bodyEnd = '<!--ssr-gtm-body-end-->';

  if (isAdminRoute) {
    return stripMarkerSection(
      stripMarkerSection(html, headStart, headEnd),
      bodyStart,
      bodyEnd
    );
  }
  return html
    .replace(headStart, '')
    .replace(headEnd, '')
    .replace(bodyStart, '')
    .replace(bodyEnd, '');
}

function injectRouteHtml(template, appHtml, seoTagsHtml, initialData, routePath) {
  let html = applyGtmMarkers(template, routePath);

  const seoStartMarker = '<!--ssr-seo-start-->';
  const seoEndMarker = '<!--ssr-seo-end-->';
  const startIdx = html.indexOf(seoStartMarker);
  const endIdx = html.indexOf(seoEndMarker);
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    html =
      html.slice(0, startIdx) +
      seoTagsHtml +
      html.slice(endIdx + seoEndMarker.length);
  }

  if (html.includes('<!--ssr-outlet-->')) {
    html = html.replace('<!--ssr-outlet-->', appHtml);
  } else {
    html = html.replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`);
  }

  const serialized = serializeSafeJsonForHtml(initialData);
  const dataScript = `<script id="h1-ssr-data" type="application/json">${serialized}</script>`;
  html = html.replace('</body>', `${dataScript}\n  </body>`);
  return html;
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
  const homeResult = await ssrMod.renderRequest('/', canonicalOrigin);
  const sharedInitialData = homeResult.initialData;
  const bookRoutes = await ssrMod.listBookRoutes(sharedInitialData);

  const staticRoutes = [
    '/',
    '/books',
    '/news',
    '/about',
    '/contact',
    '/terms',
    '/admin',
    ...bookRoutes,
  ];

  const uniqueRoutes = Array.from(new Set(staticRoutes));

  for (const routePath of uniqueRoutes) {
    const rendered =
      routePath === '/'
        ? homeResult
        : await ssrMod.renderRequest(routePath, canonicalOrigin, sharedInitialData);
    const html = injectRouteHtml(
      baseTemplate,
      rendered.appHtml,
      rendered.seoTagsHtml,
      sharedInitialData,
      routePath
    );
    const outFile = routeToOutputFile(routePath);
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, html, 'utf-8');
  }

  // Generate sitemap.xml for all public prerendered routes
  const lastMod = new Date().toISOString().slice(0, 10);
  const publicRoutes = uniqueRoutes.filter((r) => r !== '/admin');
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
    `Prerendered ${uniqueRoutes.length} routes (${bookRoutes.length} book pages) for ${canonicalOrigin}`
  );
}

run().catch((err) => {
  console.error('Prerender failed:', err);
  process.exit(1);
});
