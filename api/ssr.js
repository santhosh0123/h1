// Vercel function. Static files and prerendered pages are served first; everything else lands
// here: uploaded images, books added since the last build, account pages, and missing pages.
import fs from 'node:fs';
import path from 'node:path';
import { getMediaAsset, MEDIA_PATH_RE, renderPage } from '../dist-ssr/entry-server.js';

const FALLBACK_ORIGIN = 'https://h1publishing.com';

let cachedTemplate = '';

function readTemplate() {
  if (!cachedTemplate) {
    cachedTemplate = fs.readFileSync(
      path.join(process.cwd(), 'dist-ssr', 'template.html'),
      'utf-8'
    );
  }
  return cachedTemplate;
}

function resolveOrigin() {
  const configured = (
    process.env.VITE_CANONICAL_ORIGIN ||
    process.env.APP_URL ||
    ''
  ).trim();
  try {
    if (/^https?:\/\//i.test(configured)) return new URL(configured).origin;
  } catch {
    // Fall through to the public domain
  }
  return FALLBACK_ORIGIN;
}

function resolveRequestPath(req) {
  const url = new URL(req.url || '/', 'http://localhost');
  // vercel.json passes the visitor's path along in case the rewrite replaced req.url
  const forwarded = url.searchParams.get('__path');
  if (url.pathname === '/api/ssr' && forwarded) {
    return forwarded.startsWith('/') ? forwarded : `/${forwarded}`;
  }
  return url.pathname;
}

function sendText(res, status, message) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(message);
}

async function sendMedia(res, mediaId) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(mediaId)) {
    sendText(res, 400, 'Invalid media identifier.');
    return;
  }
  const asset = await getMediaAsset(mediaId);
  if (!asset) {
    sendText(res, 404, 'Media asset not found.');
    return;
  }
  res.statusCode = 200;
  res.setHeader('Content-Type', asset.contentType);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.end(asset.buffer);
}

export default async function handler(req, res) {
  try {
    const requestPath = resolveRequestPath(req);

    const mediaMatch = MEDIA_PATH_RE.exec(requestPath);
    if (mediaMatch) {
      await sendMedia(res, mediaMatch[1]);
      return;
    }
    if (/\.[a-zA-Z0-9]+$/.test(requestPath) && !requestPath.endsWith('.html')) {
      sendText(res, 404, 'Not found.');
      return;
    }

    const page = await renderPage(requestPath, resolveOrigin(), readTemplate());
    res.statusCode = page.status;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
      'Cache-Control',
      page.complete
        ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=300'
        : 'no-store'
    );
    res.end(page.html);
  } catch (err) {
    console.error('Page render error:', err);
    sendText(res, 500, 'This page could not be loaded. Please try again shortly.');
  }
}
