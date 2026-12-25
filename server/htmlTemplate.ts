import type { InitialStorefrontData } from '../src/types/store';
import { serializeSafeJsonForHtml } from '../src/utils/seo';

function stripMarkerSection(html: string, startMarker: string, endMarker: string): string {
  const startIdx = html.indexOf(startMarker);
  if (startIdx === -1) return html;
  const endIdx = html.indexOf(endMarker, startIdx + startMarker.length);
  if (endIdx === -1) return html;
  return html.slice(0, startIdx) + html.slice(endIdx + endMarker.length);
}

function applyGtmBlocks(html: string, pathname: string): string {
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

/** Fills index.html with one rendered page. Used by the Node server, the Vercel function and the prerenderer. */
export function injectPageIntoTemplate(
  template: string,
  page: { appHtml: string; seoTagsHtml: string; initialData: InitialStorefrontData },
  pathname: string
): string {
  const { appHtml, seoTagsHtml, initialData } = page;
  let html = applyGtmBlocks(template, pathname);

  // Replacements are passed as functions because "$&" and friends in page content are
  // special in a replacement string and would corrupt the page.
  const seoStartMarker = '<!--ssr-seo-start-->';
  const seoEndMarker = '<!--ssr-seo-end-->';
  const startIdx = html.indexOf(seoStartMarker);
  const endIdx = html.indexOf(seoEndMarker);
  if (startIdx !== -1 && endIdx > startIdx) {
    html =
      html.slice(0, startIdx) +
      seoTagsHtml +
      html.slice(endIdx + seoEndMarker.length);
  } else {
    html = html.replace(
      /<title>[\s\S]*?<script\s+id="h1-seo-jsonld"[^>]*>[\s\S]*?<\/script>/i,
      () => seoTagsHtml
    );
  }

  const serialized = serializeSafeJsonForHtml(initialData);
  const dataScript = `<script id="h1-ssr-data" type="application/json">${serialized}</script>`;
  html = html.replace('</body>', () => `${dataScript}\n  </body>`);

  // Page content goes in last so that nothing above can match text inside it
  if (html.includes('<!--ssr-outlet-->')) {
    return html.replace('<!--ssr-outlet-->', () => appHtml);
  }
  return html.replace(
    '<div id="root"></div>',
    () => `<div id="root">${appHtml}</div>`
  );
}
