import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { injectPageIntoTemplate } from '../server/htmlTemplate';
import { MarkdownRenderer } from '../src/components/MarkdownRenderer';
import { DEFAULT_STOREFRONT_SETTINGS } from '../src/data/defaults';
import {
  type BookProduct,
  findBookUsingSlug,
  slugifyAuthorName,
} from '../src/types/store';
import { resolveBookBuyLinks } from '../src/utils/buyingLinks';
import { formatErrorMessage } from '../src/utils/errorMessage';
import { findBookBySlug, parseAppUrl } from '../src/utils/routing';
import { buildRouteSeo, renderSeoHeadTags } from '../src/utils/seo';

const book = (overrides: Partial<BookProduct>): BookProduct => ({
  id: 'id-1',
  title: 'Test Book',
  description: 'A book.',
  regularPrice: 48,
  offerPrice: 38,
  category: 'Fiction',
  images: ['https://example.com/cover.jpg'],
  isActive: true,
  ...overrides,
});

const productSeo = (selectedBook: BookProduct | null, pathname: string, catalogReady = true) =>
  buildRouteSeo({
    view: 'product',
    selectedBook,
    selectedAuthorSlug: null,
    books: selectedBook ? [selectedBook] : [],
    catalogReady,
    pathname,
    origin: 'https://example.com',
  });

test('Markdown always finishes, whatever line separators it contains', () => {
  for (const content of ['# a\u2028b', '## a\u2029b', '# a\rb', '- a\u2028b', '#### ', '# \u2028']) {
    renderToString(createElement(MarkdownRenderer, { content }));
  }
  const html = renderToString(createElement(MarkdownRenderer, { content: '# Title\u2028Body' }));
  assert.match(html, /<h2[^>]*>Title<\/h2>/);
  assert.match(html, /Body/);
});

test('author slugs stay the same for English names and are distinct for others', () => {
  assert.equal(slugifyAuthorName('S. Thomas'), 's-thomas');
  assert.equal(slugifyAuthorName("Dara O'Neil"), 'dara-oneil');
  assert.equal(slugifyAuthorName('José Núñez'), 'jose-nunez');
  const first = slugifyAuthorName('കെ. ആർ. മീര');
  const second = slugifyAuthorName('ബെന്യാമിൻ');
  assert.notEqual(first, second);
  assert.notEqual(first, 'author');
  assert.equal(parseAppUrl(`/contact/${encodeURIComponent(first)}`).authorSlug, first);
});

test('a book is found by its own address before another book\'s title', () => {
  const a = book({ id: 'a', title: 'Light', slug: 'old-light' });
  const b = book({ id: 'b', title: 'Something Else', slug: 'light' });
  assert.equal(findBookBySlug([a, b], 'light')?.id, 'b');
  assert.equal(findBookBySlug([a, b], 'old-light')?.id, 'a');
  assert.equal(findBookBySlug([book({ title: 'മറിയം' })], 'edition'), null);
});

test('a web link already in use is detected, except by the same book', () => {
  const books = [book({ id: 'a', title: 'Light' })];
  assert.equal(findBookUsingSlug(books, 'light')?.id, 'a');
  assert.equal(findBookUsingSlug(books, 'light', 'a'), null);
  assert.equal(findBookUsingSlug(books, ''), null);
});

test('retailer switches hide their links', () => {
  const item = book({ amazonUrl: 'https://amazon.com/x', secondaryUrl: 'https://bookshop.org/x' });
  const links = (amazonEnabled: boolean, secondaryEnabled: boolean) =>
    resolveBookBuyLinks(item, {
      ...DEFAULT_STOREFRONT_SETTINGS,
      amazonEnabled,
      secondaryEnabled,
    }).map((link) => new URL(link.url).hostname);
  assert.deepEqual(links(true, true), ['amazon.com', 'bookshop.org']);
  assert.deepEqual(links(false, true), ['bookshop.org']);
  assert.deepEqual(links(false, false), []);
});

test('unknown addresses are not treated as the homepage', () => {
  assert.equal(parseAppUrl('/').view, 'home');
  assert.equal(parseAppUrl('/index.html').view, 'home');
  assert.equal(parseAppUrl('/?utm_source=x').view, 'home');
  assert.equal(parseAppUrl('/nope').view, 'not-found');
});

test('book pages get Book schema with one canonical address and no invented facts', () => {
  const item = book({ title: 'Test Book', slug: 'custom', author: 'S. Thomas' });
  const seo = productSeo(item, '/books/test-book');
  assert.equal(seo.jsonLd['@type'], 'Book');
  assert.equal(seo.jsonLd.name, 'Test Book');
  assert.equal(seo.canonicalUrl, 'https://example.com/books/custom');
  assert.equal(seo.jsonLd.url, 'https://example.com/books/custom');
  assert.ok(!('datePublished' in seo.jsonLd));
  assert.ok(!('numberOfPages' in seo.jsonLd));
  const dated = productSeo(book({ publicationYear: 2024 }), '/books/test-book');
  assert.equal(dated.jsonLd.datePublished, '2024');
});

test('only pages known to be missing are hidden from search engines', () => {
  assert.match(renderSeoHeadTags(productSeo(null, '/books/x')), /noindex/);
  assert.doesNotMatch(renderSeoHeadTags(productSeo(null, '/books/x', false)), /noindex/);
  assert.doesNotMatch(renderSeoHeadTags(productSeo(book({}), '/books/test-book')), /noindex/);
});

test('dollar signs in content do not corrupt the page', () => {
  const tricky = "$& $` $' $$ $1";
  const html = injectPageIntoTemplate(
    '<head><!--ssr-seo-start--><title>x</title><!--ssr-seo-end--></head><body><div id="root"><!--ssr-outlet--></div></body>',
    {
      appHtml: `<p>${tricky}</p>`,
      seoTagsHtml: `<title>${tricky}</title>`,
      initialData: {
        products: [book({ description: tricky })],
        hasCloudProducts: true,
        productsLoaded: true,
        news: [],
        hasCloudNews: false,
        newsLoaded: true,
        settings: DEFAULT_STOREFRONT_SETTINGS,
        settingsLoaded: true,
        ssrYear: 2026,
      },
    },
    '/'
  );
  assert.ok(html.includes(`<p>${tricky}</p>`));
  assert.ok(html.includes(`<title>${tricky}</title>`));
  const data = /<script id="h1-ssr-data"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  assert.equal(JSON.parse(data![1]).products[0].description, tricky);
});

test('error messages never expose account details', () => {
  const raw = JSON.stringify({
    error: 'Missing or insufficient permissions.',
    path: 'users/secret-uid',
    authInfo: { userId: 'secret-uid', email: 'reader@example.com' },
  });
  assert.equal(
    formatErrorMessage(new Error(raw), 'Failed'),
    'Missing or insufficient permissions.'
  );
  assert.equal(formatErrorMessage(new Error('Plain reason'), 'Failed'), 'Plain reason');
  assert.equal(formatErrorMessage('odd', 'Failed'), 'Failed');
});
