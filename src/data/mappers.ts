import {
  DEFAULT_FOOTER_COLUMNS,
  DEFAULT_FOOTER_NAV_LINKS,
  BookHeroScrimOption,
  BookProduct,
  BuyLinkItem,
  FooterColumnItem,
  FooterNavLinkItem,
  HeroExploreActionOption,
  HeroScrimOption,
  HeroStyleOption,
  HomeNewsletterPositionOption,
  NewsPost,
  ProductionSpecItem,
  StorefrontSettings,
} from '../types/store';
import { DEFAULT_STOREFRONT_SETTINGS } from './defaults';
import { sanitizeHrefTarget } from '../utils/urlSanitizer';

export function coerceIsoTimestamp(val: unknown): string | undefined {
  if (typeof val === 'string') return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate?: unknown }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return undefined;
}

function mapProductionSpecs(raw: unknown): ProductionSpecItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter(
      (entry): entry is Record<string, unknown> =>
        typeof entry === 'object' && entry !== null
    )
    .slice(0, 6)
    .map((entry) => ({
      title: String(entry.title ?? '').trim().slice(0, 120),
      detail: String(entry.detail ?? '').trim().slice(0, 400),
    }))
    .filter((entry) => entry.title.length > 0 || entry.detail.length > 0);
}

function mapBuyLinks(raw: unknown): BuyLinkItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter(
      (entry): entry is Record<string, unknown> =>
        typeof entry === 'object' && entry !== null
    )
    .slice(0, 6)
    .map((entry) => ({
      label: String(entry.label ?? '').trim().slice(0, 80),
      url: String(entry.url ?? '').trim().slice(0, 600),
    }))
    .filter((entry) => entry.label.length > 0 && entry.url.length > 0);
}

function mapBookHeroScrim(raw: unknown): BookHeroScrimOption | undefined {
  if (raw === 'default' || raw === 'light' || raw === 'balanced' || raw === 'deep') {
    return raw;
  }
  return undefined;
}

export function mapProductDoc(id: string, data: Record<string, unknown>): BookProduct {
  return {
    id,
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    regularPrice: Number(data.regularPrice ?? 0),
    offerPrice: Number(data.offerPrice ?? 0),
    category: String(data.category ?? 'Uncategorized'),
    images: Array.isArray(data.images) ? data.images.map(String) : [],
    isActive: Boolean(data.isActive),
    author: typeof data.author === 'string' ? data.author : undefined,
    language:
      typeof data.language === 'string' && data.language.trim()
        ? data.language.trim()
        : undefined,
    isbn: typeof data.isbn === 'string' ? data.isbn : undefined,
    format: typeof data.format === 'string' ? data.format : undefined,
    pages: typeof data.pages === 'number' ? data.pages : undefined,
    publicationYear:
      typeof data.publicationYear === 'number' ? data.publicationYear : undefined,
    publisher: typeof data.publisher === 'string' ? data.publisher : undefined,
    amazonUrl: typeof data.amazonUrl === 'string' ? data.amazonUrl : undefined,
    secondaryUrl: typeof data.secondaryUrl === 'string' ? data.secondaryUrl : undefined,
    buyLinks: mapBuyLinks(data.buyLinks),
    showProductionSpecs:
      typeof data.showProductionSpecs === 'boolean' ? data.showProductionSpecs : undefined,
    productionSpecs: mapProductionSpecs(data.productionSpecs),
    heroEyebrow: typeof data.heroEyebrow === 'string' ? data.heroEyebrow : undefined,
    heroTagline: typeof data.heroTagline === 'string' ? data.heroTagline : undefined,
    heroSubtitle:
      typeof data.heroSubtitle === 'string'
        ? data.heroSubtitle.slice(0, 150)
        : undefined,
    heroScrim: mapBookHeroScrim(data.heroScrim),
    heroBackgroundImage:
      typeof data.heroBackgroundImage === 'string' && data.heroBackgroundImage.trim()
        ? data.heroBackgroundImage.trim()
        : undefined,
    heroPageImage:
      typeof data.heroPageImage === 'string' && data.heroPageImage.trim()
        ? data.heroPageImage.trim()
        : undefined,
    heroCoverImage:
      typeof data.heroCoverImage === 'string' && data.heroCoverImage.trim()
        ? data.heroCoverImage.trim()
        : undefined,
    slug: typeof data.slug === 'string' && data.slug.trim() ? data.slug.trim() : undefined,
    createdAt: coerceIsoTimestamp(data.createdAt),
    updatedAt: coerceIsoTimestamp(data.updatedAt),
  };
}

export function mapNewsDoc(id: string, data: Record<string, unknown>): NewsPost {
  return {
    id,
    title: String(data.title ?? ''),
    summary: typeof data.summary === 'string' ? data.summary : undefined,
    markdownContent: String(data.markdownContent ?? ''),
    publishedDate: String(data.publishedDate ?? ''),
    coverImage: typeof data.coverImage === 'string' ? data.coverImage : undefined,
    isPublished: Boolean(data.isPublished),
    createdAt: coerceIsoTimestamp(data.createdAt),
    updatedAt: coerceIsoTimestamp(data.updatedAt),
  };
}

export function sanitizeFooterTarget(raw: string): string {
  const trimmed = raw.trim().slice(0, 300);
  if (!trimmed) return '';
  if (/^(home|books|authors|news|about|contact|terms)$/i.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const safe = sanitizeHrefTarget(trimmed, {
    allowInternalPaths: true,
    allowMailto: true,
    maxLen: 300,
  });
  return safe ? safe.href : '';
}

function mapFooterNavLinks(raw: unknown): FooterNavLinkItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter(
      (entry): entry is Record<string, unknown> =>
        typeof entry === 'object' && entry !== null
    )
    .slice(0, 10)
    .map((entry) => ({
      label: String(entry.label ?? '').trim().slice(0, 60),
      target: sanitizeFooterTarget(String(entry.target ?? '')),
    }))
    .filter((entry) => entry.label.length > 0 && entry.target.length > 0);
}

function mapFooterColumns(raw: unknown): FooterColumnItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter(
      (entry): entry is Record<string, unknown> =>
        typeof entry === 'object' && entry !== null
    )
    .slice(0, 4)
    .map((entry) => ({
      heading: String(entry.heading ?? '').trim().slice(0, 80),
      body: String(entry.body ?? '').trim().slice(0, 400),
    }))
    .filter((entry) => entry.heading.length > 0 || entry.body.length > 0);
}

export function parseHeroStyle(raw: unknown): HeroStyleOption {
  return raw === 'modal' ? 'modal' : 'editorial';
}

export function parseHeroScrim(raw: unknown): HeroScrimOption {
  if (raw === 'light' || raw === 'deep') return raw;
  return 'balanced';
}

export function parseHeroExploreAction(raw: unknown): HeroExploreActionOption {
  return raw === 'modal' ? 'modal' : 'scroll';
}

export function parseHomeNewsletterPosition(raw: unknown): HomeNewsletterPositionOption {
  return raw === 'bottom' ? 'bottom' : 'top';
}

export function mapStorefrontSettingsData(
  data: Record<string, unknown>
): StorefrontSettings {
  return {
    directBagEnabled:
      typeof data.directBagEnabled === 'boolean'
        ? data.directBagEnabled
        : DEFAULT_STOREFRONT_SETTINGS.directBagEnabled,
    amazonEnabled:
      typeof data.amazonEnabled === 'boolean'
        ? data.amazonEnabled
        : DEFAULT_STOREFRONT_SETTINGS.amazonEnabled,
    amazonLabel:
      typeof data.amazonLabel === 'string' && data.amazonLabel.trim()
        ? data.amazonLabel
        : DEFAULT_STOREFRONT_SETTINGS.amazonLabel,
    amazonUrlTemplate:
      typeof data.amazonUrlTemplate === 'string'
        ? data.amazonUrlTemplate
        : DEFAULT_STOREFRONT_SETTINGS.amazonUrlTemplate,
    secondaryEnabled:
      typeof data.secondaryEnabled === 'boolean'
        ? data.secondaryEnabled
        : DEFAULT_STOREFRONT_SETTINGS.secondaryEnabled,
    secondaryLabel:
      typeof data.secondaryLabel === 'string' && data.secondaryLabel.trim()
        ? data.secondaryLabel
        : DEFAULT_STOREFRONT_SETTINGS.secondaryLabel,
    secondaryUrlTemplate:
      typeof data.secondaryUrlTemplate === 'string'
        ? data.secondaryUrlTemplate
        : DEFAULT_STOREFRONT_SETTINGS.secondaryUrlTemplate,
    contactEmail:
      typeof data.contactEmail === 'string'
        ? data.contactEmail
        : DEFAULT_STOREFRONT_SETTINGS.contactEmail,
    instagramEnabled:
      typeof data.instagramEnabled === 'boolean'
        ? data.instagramEnabled
        : DEFAULT_STOREFRONT_SETTINGS.instagramEnabled,
    instagramUrl:
      typeof data.instagramUrl === 'string'
        ? data.instagramUrl
        : DEFAULT_STOREFRONT_SETTINGS.instagramUrl,
    twitterEnabled:
      typeof data.twitterEnabled === 'boolean'
        ? data.twitterEnabled
        : DEFAULT_STOREFRONT_SETTINGS.twitterEnabled,
    twitterUrl:
      typeof data.twitterUrl === 'string'
        ? data.twitterUrl
        : DEFAULT_STOREFRONT_SETTINGS.twitterUrl,
    youtubeEnabled:
      typeof data.youtubeEnabled === 'boolean'
        ? data.youtubeEnabled
        : DEFAULT_STOREFRONT_SETTINGS.youtubeEnabled,
    youtubeUrl:
      typeof data.youtubeUrl === 'string'
        ? data.youtubeUrl
        : DEFAULT_STOREFRONT_SETTINGS.youtubeUrl,
    facebookEnabled:
      typeof data.facebookEnabled === 'boolean'
        ? data.facebookEnabled
        : DEFAULT_STOREFRONT_SETTINGS.facebookEnabled,
    facebookUrl:
      typeof data.facebookUrl === 'string'
        ? data.facebookUrl
        : DEFAULT_STOREFRONT_SETTINGS.facebookUrl,
    linkedinEnabled:
      typeof data.linkedinEnabled === 'boolean'
        ? data.linkedinEnabled
        : DEFAULT_STOREFRONT_SETTINGS.linkedinEnabled,
    linkedinUrl:
      typeof data.linkedinUrl === 'string'
        ? data.linkedinUrl
        : DEFAULT_STOREFRONT_SETTINGS.linkedinUrl,
    threadsEnabled:
      typeof data.threadsEnabled === 'boolean'
        ? data.threadsEnabled
        : DEFAULT_STOREFRONT_SETTINGS.threadsEnabled,
    threadsUrl:
      typeof data.threadsUrl === 'string'
        ? data.threadsUrl
        : DEFAULT_STOREFRONT_SETTINGS.threadsUrl,
    tiktokEnabled:
      typeof data.tiktokEnabled === 'boolean'
        ? data.tiktokEnabled
        : DEFAULT_STOREFRONT_SETTINGS.tiktokEnabled,
    tiktokUrl:
      typeof data.tiktokUrl === 'string'
        ? data.tiktokUrl
        : DEFAULT_STOREFRONT_SETTINGS.tiktokUrl,
    pinterestEnabled:
      typeof data.pinterestEnabled === 'boolean'
        ? data.pinterestEnabled
        : DEFAULT_STOREFRONT_SETTINGS.pinterestEnabled,
    pinterestUrl:
      typeof data.pinterestUrl === 'string'
        ? data.pinterestUrl
        : DEFAULT_STOREFRONT_SETTINGS.pinterestUrl,
    mastodonEnabled:
      typeof data.mastodonEnabled === 'boolean'
        ? data.mastodonEnabled
        : DEFAULT_STOREFRONT_SETTINGS.mastodonEnabled,
    mastodonUrl:
      typeof data.mastodonUrl === 'string'
        ? data.mastodonUrl
        : DEFAULT_STOREFRONT_SETTINGS.mastodonUrl,
    heroStyle: parseHeroStyle(data.heroStyle),
    heroScrim: parseHeroScrim(data.heroScrim),
    heroExploreLabel:
      typeof data.heroExploreLabel === 'string' && data.heroExploreLabel.trim()
        ? data.heroExploreLabel
        : DEFAULT_STOREFRONT_SETTINGS.heroExploreLabel,
    heroExploreAction: parseHeroExploreAction(data.heroExploreAction),
    heroShowAuthorBtn:
      typeof data.heroShowAuthorBtn === 'boolean'
        ? data.heroShowAuthorBtn
        : DEFAULT_STOREFRONT_SETTINGS.heroShowAuthorBtn,
    heroAuthorBtnLabel:
      typeof data.heroAuthorBtnLabel === 'string' && data.heroAuthorBtnLabel.trim()
        ? data.heroAuthorBtnLabel
        : DEFAULT_STOREFRONT_SETTINGS.heroAuthorBtnLabel,
    heroShowMoreBtn:
      typeof data.heroShowMoreBtn === 'boolean'
        ? data.heroShowMoreBtn
        : DEFAULT_STOREFRONT_SETTINGS.heroShowMoreBtn,
    heroMoreBtnLabel:
      typeof data.heroMoreBtnLabel === 'string' && data.heroMoreBtnLabel.trim()
        ? data.heroMoreBtnLabel
        : DEFAULT_STOREFRONT_SETTINGS.heroMoreBtnLabel,
    heroShowMeta:
      typeof data.heroShowMeta === 'boolean'
        ? data.heroShowMeta
        : DEFAULT_STOREFRONT_SETTINGS.heroShowMeta,
    heroShowDescription:
      typeof data.heroShowDescription === 'boolean'
        ? data.heroShowDescription
        : DEFAULT_STOREFRONT_SETTINGS.heroShowDescription,
    carouselBookIds: Array.isArray(data.carouselBookIds)
      ? data.carouselBookIds
          .map((id) => String(id ?? '').trim())
          .filter(Boolean)
          .slice(0, 10)
      : DEFAULT_STOREFRONT_SETTINGS.carouselBookIds,
    homeCategoryOrder: Array.isArray(data.homeCategoryOrder)
      ? Array.from(
          new Set(
            data.homeCategoryOrder
              .map((cat) => String(cat ?? '').trim().slice(0, 80))
              .filter(Boolean)
          )
        ).slice(0, 25)
      : DEFAULT_STOREFRONT_SETTINGS.homeCategoryOrder,
    homeNewsletterEnabled:
      typeof data.homeNewsletterEnabled === 'boolean'
        ? data.homeNewsletterEnabled
        : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterEnabled,
    homeNewsletterEyebrow:
      typeof data.homeNewsletterEyebrow === 'string'
        ? data.homeNewsletterEyebrow.slice(0, 80)
        : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterEyebrow,
    homeNewsletterTitle:
      typeof data.homeNewsletterTitle === 'string'
        ? data.homeNewsletterTitle.slice(0, 160)
        : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterTitle,
    homeNewsletterDescription:
      typeof data.homeNewsletterDescription === 'string'
        ? data.homeNewsletterDescription.slice(0, 400)
        : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterDescription,
    homeNewsletterCtaLabel:
      typeof data.homeNewsletterCtaLabel === 'string' && data.homeNewsletterCtaLabel.trim()
        ? data.homeNewsletterCtaLabel.slice(0, 60)
        : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterCtaLabel,
    homeNewsletterNewsId:
      typeof data.homeNewsletterNewsId === 'string'
        ? data.homeNewsletterNewsId.trim().slice(0, 128)
        : DEFAULT_STOREFRONT_SETTINGS.homeNewsletterNewsId,
    homeNewsletterPosition: parseHomeNewsletterPosition(data.homeNewsletterPosition),
    footerBrandTitle:
      typeof data.footerBrandTitle === 'string'
        ? data.footerBrandTitle.slice(0, 80)
        : DEFAULT_STOREFRONT_SETTINGS.footerBrandTitle,
    footerTagline:
      typeof data.footerTagline === 'string'
        ? data.footerTagline.slice(0, 200)
        : DEFAULT_STOREFRONT_SETTINGS.footerTagline,
    footerShowNav:
      typeof data.footerShowNav === 'boolean'
        ? data.footerShowNav
        : DEFAULT_STOREFRONT_SETTINGS.footerShowNav,
    footerNavLinks:
      mapFooterNavLinks(data.footerNavLinks) ??
      DEFAULT_FOOTER_NAV_LINKS.map((item) => ({ ...item })),
    footerShowColumns:
      typeof data.footerShowColumns === 'boolean'
        ? data.footerShowColumns
        : DEFAULT_STOREFRONT_SETTINGS.footerShowColumns,
    footerColumns:
      mapFooterColumns(data.footerColumns) ??
      DEFAULT_FOOTER_COLUMNS.map((item) => ({ ...item })),
    footerShowSocial:
      typeof data.footerShowSocial === 'boolean'
        ? data.footerShowSocial
        : DEFAULT_STOREFRONT_SETTINGS.footerShowSocial,
    footerCopyright:
      typeof data.footerCopyright === 'string'
        ? data.footerCopyright.slice(0, 160)
        : DEFAULT_STOREFRONT_SETTINGS.footerCopyright,
    termsEnabled:
      typeof data.termsEnabled === 'boolean'
        ? data.termsEnabled
        : DEFAULT_STOREFRONT_SETTINGS.termsEnabled,
    termsRequiredForNewUsers:
      typeof data.termsRequiredForNewUsers === 'boolean'
        ? data.termsRequiredForNewUsers
        : DEFAULT_STOREFRONT_SETTINGS.termsRequiredForNewUsers,
    termsTitle:
      typeof data.termsTitle === 'string' && data.termsTitle.trim()
        ? data.termsTitle.slice(0, 160)
        : DEFAULT_STOREFRONT_SETTINGS.termsTitle,
    termsContent:
      typeof data.termsContent === 'string' && data.termsContent.trim()
        ? data.termsContent.slice(0, 15000)
        : DEFAULT_STOREFRONT_SETTINGS.termsContent,
    termsVersion:
      typeof data.termsVersion === 'number' &&
      Number.isInteger(data.termsVersion) &&
      data.termsVersion >= 1
        ? Math.min(10000, data.termsVersion)
        : DEFAULT_STOREFRONT_SETTINGS.termsVersion,
    termsUpdatedDate:
      typeof data.termsUpdatedDate === 'string' && data.termsUpdatedDate.trim()
        ? data.termsUpdatedDate.slice(0, 40)
        : DEFAULT_STOREFRONT_SETTINGS.termsUpdatedDate,
    updatedAt: coerceIsoTimestamp(data.updatedAt),
  };
}
