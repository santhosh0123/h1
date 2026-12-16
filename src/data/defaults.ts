import {
  DEFAULT_FOOTER_COLUMNS,
  DEFAULT_FOOTER_NAV_LINKS,
  StorefrontSettings,
} from '../types/store';

export const DEFAULT_TERMS_CONTENT = `## 1. Welcome to h1 Publishing

By accessing **h1publishing.com** or signing in with your Google account, you agree to abide by these Terms & Conditions. If you do not agree, please decline and sign out.

## 2. Reader Accounts & Sign-In

- Reader accounts authenticate via verified Google Sign-In.
- Your display name and verified email address are stored solely to maintain your reader profile and press preferences.
- You are responsible for keeping your Google credentials secure and providing accurate profile details.

## 3. Editorial Content & Intellectual Property

- All book synopses, monographs, interior plates, essays, typography, and press dispatches published on h1 Publishing remain the intellectual property of h1 Publishing and its respective authors.
- You may browse, read, and share links to public pages for personal, non-commercial use. Automated scraping, redistribution, or commercial reproduction without written permission is prohibited.

## 4. Third-Party Bookseller Links

- Purchasing links on edition pages direct you to independent external retailers (such as Amazon or Bookshop.org).
- Any purchases made on third-party websites are governed by those retailers' own terms, pricing, shipping policies, and privacy notices.

## 5. Acceptable Use

You agree not to misuse the platform, attempt unauthorized access to administrative workspaces or private records, or submit harmful links, automated abuse, or deceptive content.

## 6. Updates & Contact

h1 Publishing may revise these Terms & Conditions as our publishing house evolves. Questions regarding these terms or rights inquiries can be directed to [press@h1publishing.com](mailto:press@h1publishing.com).`;

export const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = {
  directBagEnabled: false,
  amazonEnabled: true,
  amazonLabel: 'Buy on Amazon',
  amazonUrlTemplate: '',
  secondaryEnabled: true,
  secondaryLabel: 'Buy on Bookshop.org',
  secondaryUrlTemplate: '',
  contactEmail: 'press@h1publishing.com',
  instagramEnabled: true,
  instagramUrl: 'https://instagram.com/h1publishing',
  twitterEnabled: true,
  twitterUrl: 'https://x.com/h1publishing',
  youtubeEnabled: true,
  youtubeUrl: 'https://youtube.com/@h1publishing',
  facebookEnabled: false,
  facebookUrl: '',
  linkedinEnabled: false,
  linkedinUrl: '',
  threadsEnabled: false,
  threadsUrl: '',
  tiktokEnabled: false,
  tiktokUrl: '',
  pinterestEnabled: false,
  pinterestUrl: '',
  mastodonEnabled: false,
  mastodonUrl: '',
  heroStyle: 'editorial',
  heroScrim: 'balanced',
  heroExploreLabel: 'Explore the Book',
  heroExploreAction: 'scroll',
  heroShowAuthorBtn: true,
  heroAuthorBtnLabel: 'Meet the Author',
  heroShowMoreBtn: true,
  heroMoreBtnLabel: 'Buy Book',
  heroShowMeta: true,
  heroShowDescription: true,
  carouselBookIds: [],
  homeCategoryOrder: [],
  homeNewsletterEnabled: true,
  homeNewsletterEyebrow: 'Press Dispatch',
  homeNewsletterTitle: '',
  homeNewsletterDescription: '',
  homeNewsletterCtaLabel: 'Read Dispatch',
  homeNewsletterNewsId: '',
  homeNewsletterPosition: 'top',
  footerBrandTitle: 'h1 Publishing',
  footerTagline: 'Independent literary & monograph publishing house',
  footerShowNav: true,
  footerNavLinks: DEFAULT_FOOTER_NAV_LINKS.map((item) => ({ ...item })),
  footerShowColumns: true,
  footerColumns: DEFAULT_FOOTER_COLUMNS.map((item) => ({ ...item })),
  footerShowSocial: true,
  footerCopyright: '© {year} h1 Publishing. All rights reserved.',
  termsEnabled: true,
  termsRequiredForNewUsers: true,
  termsTitle: 'Terms & Conditions',
  termsContent: DEFAULT_TERMS_CONTENT,
  termsVersion: 1,
  termsUpdatedDate: '2026-12-15',
};
