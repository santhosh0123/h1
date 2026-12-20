import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { NextFunction, Request, Response } from 'express';
import type { InitialStorefrontData } from './src/types/store.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

interface SsrRenderResult {
  appHtml: string;
  seoTagsHtml: string;
  initialData: InitialStorefrontData;
}

interface StoredMediaAsset {
  contentType: string;
  buffer: Buffer;
}

interface SsrRenderModule {
  renderRequest: (url: string, origin: string) => Promise<SsrRenderResult>;
  getMediaAsset: (mediaId: string) => Promise<StoredMediaAsset | null>;
}

function serializeSafeJsonForHtml(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

const CONFIGURED_ORIGIN = (() => {
  const candidate = (
    process.env.VITE_CANONICAL_ORIGIN ||
    process.env.APP_URL ||
    ''
  ).trim();
  if (!candidate || !/^https?:\/\//i.test(candidate)) return '';
  try {
    return new URL(candidate).origin;
  } catch {
    return '';
  }
})();

const SAFE_HOST_HEADER_RE = /^[a-zA-Z0-9.-]+(?::[0-9]{1,5})?$/;

function getRequestOrigin(req: Request): string {
  if (CONFIGURED_ORIGIN) {
    return CONFIGURED_ORIGIN;
  }
  const protoHeader = req.headers['x-forwarded-proto'];
  const rawProto = Array.isArray(protoHeader)
    ? protoHeader[0]
    : (protoHeader || req.protocol || 'https').split(',')[0].trim().toLowerCase();
  const proto = rawProto === 'http' || rawProto === 'https' ? rawProto : 'https';
  const rawHost = (req.get('host') || '').trim();
  const host = SAFE_HOST_HEADER_RE.test(rawHost) ? rawHost : `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function buildContentSecurityPolicy(): string {
  const scriptSrc = isProduction
    ? "script-src 'self' https://www.googletagmanager.com https://apis.google.com https://accounts.google.com https://www.gstatic.com"
    : "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://apis.google.com https://accounts.google.com https://www.gstatic.com";

  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' https: data: blob:",
    "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firebasestorage.googleapis.com https://accounts.google.com https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com",
    "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://www.googletagmanager.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

function applySecurityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), interest-cohort=()'
  );
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Content-Security-Policy', buildContentSecurityPolicy());
  if (isProduction) {
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains'
    );
  }
  next();
}

function stripMarkerSection(html: string, startMarker: string, endMarker: string): string {
  const startIdx = html.indexOf(startMarker);
  if (startIdx === -1) return html;
  const endIdx = html.indexOf(endMarker, startIdx + startMarker.length);
  if (endIdx === -1) return html;
  return html.slice(0, startIdx) + html.slice(endIdx + endMarker.length);
}

function applySsrGtmBlocks(html: string, pathname: string): string {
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

function injectSsrIntoHtml(
  template: string,
  appHtml: string,
  seoTagsHtml: string,
  initialData: InitialStorefrontData,
  pathname: string
): string {
  let html = applySsrGtmBlocks(template, pathname);

  const seoStartMarker = '<!--ssr-seo-start-->';
  const seoEndMarker = '<!--ssr-seo-end-->';
  const startIdx = html.indexOf(seoStartMarker);
  const endIdx = html.indexOf(seoEndMarker);
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    html =
      html.slice(0, startIdx) +
      seoTagsHtml +
      html.slice(endIdx + seoEndMarker.length);
  } else {
    html = html.replace(
      /<title>[\s\S]*?<script\s+id="h1-seo-jsonld"[^>]*>[\s\S]*?<\/script>/i,
      seoTagsHtml
    );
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

async function createAppServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(applySecurityHeaders);

  const distDir = path.resolve(__dirname, 'dist');
  const ssrTemplatePath = path.resolve(__dirname, 'dist-ssr/template.html');
  const prodTemplatePath = fs.existsSync(ssrTemplatePath)
    ? ssrTemplatePath
    : path.resolve(distDir, 'index.html');
  const prodTemplate = isProduction
    ? fs.readFileSync(prodTemplatePath, 'utf-8')
    : '';
  let prodSsrModule: SsrRenderModule | null = null;
  let vite: Awaited<ReturnType<typeof import('vite')['createServer']>> | null = null;

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
      })
    );
  }

  const loadServerModule = async (): Promise<SsrRenderModule> => {
    if (isProduction) {
      if (!prodSsrModule) {
        const entryUrl = pathToFileURL(
          path.resolve(__dirname, 'dist-ssr/entry-server.js')
        ).href;
        prodSsrModule = (await import(entryUrl)) as SsrRenderModule;
      }
      return prodSsrModule;
    }
    return (await vite!.ssrLoadModule(
      '/src/entry-server.tsx'
    )) as SsrRenderModule;
  };

  app.get('/media/:mediaId', async (req: Request, res: Response) => {
    const rawParam = req.params.mediaId;
    const mediaId = (Array.isArray(rawParam) ? rawParam[0] : rawParam || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(mediaId)) {
      res.status(400).send('Invalid media identifier.');
      return;
    }

    try {
      const renderMod = await loadServerModule();
      const asset = await renderMod.getMediaAsset(mediaId);
      if (!asset || asset.buffer.length === 0) {
        res.status(404).send('Media asset not found.');
        return;
      }

      res.status(200);
      res.setHeader('Content-Type', asset.contentType);
      res.setHeader('Content-Length', String(asset.buffer.length));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.end(asset.buffer);
    } catch (err) {
      if (vite && err instanceof Error) {
        vite.ssrFixStacktrace(err);
      }
      console.error('Media serve error:', err);
      res.status(500).send('Failed to retrieve media asset.');
    }
  });

  app.get('*', async (req: Request, res: Response, next: NextFunction) => {
    const url = req.originalUrl || '/';
    const cleanPath = url.split('?')[0];
    if (/\.[a-zA-Z0-9]+$/.test(cleanPath) && !cleanPath.endsWith('.html')) {
      return next();
    }

    try {
      const templateHtml = isProduction
        ? prodTemplate
        : await vite!.transformIndexHtml(
            url,
            fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8')
          );

      const renderMod = await loadServerModule();

      const origin = getRequestOrigin(req);
      const { appHtml, seoTagsHtml, initialData } = await renderMod.renderRequest(
        url,
        origin
      );
      const finalHtml = injectSsrIntoHtml(
        templateHtml,
        appHtml,
        seoTagsHtml,
        initialData,
        cleanPath
      );

      res
        .status(200)
        .set({
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache',
        })
        .end(finalHtml);
    } catch (err) {
      if (vite && err instanceof Error) {
        vite.ssrFixStacktrace(err);
      }
      console.error('SSR render error:', err);
      next(err);
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`h1 Publishing SSR server listening on http://0.0.0.0:${PORT}`);
  });
}

void createAppServer();
