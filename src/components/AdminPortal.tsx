import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Database,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Globe,
  ImagePlus,
  LayoutGrid,
  LogOut,
  Mail,
  Newspaper,
  Plus,
  Settings as SettingsIcon,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { STUDIO_IMAGE_PRESETS } from '../data/catalogSeed';
import { isBootstrappedAdminEmail, uploadBookCoverImage } from '../lib/firebase';
import {
  assignAdminRole,
  createNewsPost,
  createProduct,
  DEFAULT_TERMS_CONTENT,
  deleteNewsPost,
  deleteProduct,
  diagnoseStorefrontWriteAccess,
  fetchAllAdmins,
  fetchAllUsersAdmin,
  NewsPostInput,
  ProductInput,
  revokeAdminRole,
  saveHomeCategoryOrder,
  saveStorefrontSettings,
  StorefrontSaveError,
  StorefrontWriteDiagnostic,
  updateNewsPost,
  updateProduct,
} from '../services/firestoreService';
import { deleteEbook } from '../services/ebookService';
import {
  AdminRecord,
  BookHeroScrimOption,
  BookProduct,
  BuyLinkItem,
  DEFAULT_CATEGORIES,
  DEFAULT_FOOTER_COLUMNS,
  DEFAULT_FOOTER_NAV_LINKS,
  DEFAULT_LANGUAGES,
  DEFAULT_PRODUCTION_SPECS,
  extractAsciiBookSlug,
  findBookUsingSlug,
  FooterColumnItem,
  FooterNavLinkItem,
  getBookSlug,
  HeroExploreActionOption,
  HeroScrimOption,
  HeroStyleOption,
  NewsPost,
  ProductionSpecItem,
  sanitizeBookSlug,
  StorefrontSettings,
  UserAccount,
} from '../types/store';
import { SEO_TITLE_MAX_LENGTH, trimSeoTitle } from '../utils/seo';
import { formatErrorMessage as formatSafeErrorMessage } from '../utils/errorMessage';
import { SOCIAL_PLATFORMS } from '../utils/socialLinks';
import { sanitizeExternalHttpUrl, sanitizeImageUrl } from '../utils/urlSanitizer';
import { AdminEbookPanel } from './AdminEbookPanel';
import { BookImage } from './BookImage';
import { InlineMarkdown, MarkdownRenderer } from './MarkdownRenderer';
import { SocialLinksRow } from './SocialLinksRow';

interface AdminPortalProps {
  currentUser: User | null;
  isAdmin: boolean;
  authLoading: boolean;
  products: BookProduct[];
  /** True only when the catalog loaded and is really empty. */
  canSeedCatalog: boolean;
  newsPosts: NewsPost[];
  /** True only when news loaded and is really empty. */
  canSeedNews: boolean;
  storefrontSettings: StorefrontSettings;
  /** False until the live settings have been read, so older values are never saved over them. */
  settingsReady: boolean;
  onReloadSettings: () => Promise<StorefrontSettings>;
  initialTab?: 'catalog' | 'carousel' | 'footer' | 'news' | 'terms' | 'users' | 'settings';
  onSignInGoogle: () => Promise<User | null>;
  onSignOut: () => Promise<void>;
  onRefreshCatalog: () => Promise<void>;
  onSeedCatalog: () => Promise<void>;
  onRefreshNews: () => Promise<void>;
  onSeedNews: () => Promise<void>;
  onSettingsUpdated: (settings: StorefrontSettings) => void;
}

interface ProductFormState {
  title: string;
  slug: string;
  description: string;
  regularPriceStr: string;
  offerPriceStr: string;
  category: string;
  images: string[];
  isActive: boolean;
  author: string;
  language: string;
  isbn: string;
  format: string;
  pagesStr: string;
  publicationYearStr: string;
  publisher: string;
  amazonUrl: string;
  secondaryUrl: string;
  buyLinks: BuyLinkItem[];
  showProductionSpecs: boolean;
  productionSpecs: ProductionSpecItem[];
  heroEyebrow: string;
  heroTagline: string;
  heroSubtitle: string;
  heroScrim: BookHeroScrimOption;
  heroBackgroundImage: string;
  heroPageImage: string;
  heroCoverImage: string;
}

const EMPTY_FORM_STATE: ProductFormState = {
  title: '',
  slug: '',
  description: '',
  regularPriceStr: '48',
  offerPriceStr: '38',
  category: DEFAULT_CATEGORIES[0],
  images: [],
  isActive: true,
  author: '',
  language: '',
  isbn: '',
  // Left blank on purpose: guesses here end up in the book's search-engine data
  format: '',
  pagesStr: '',
  publicationYearStr: String(new Date().getFullYear()),
  publisher: 'h1 Publishing',
  amazonUrl: '',
  secondaryUrl: '',
  buyLinks: [],
  showProductionSpecs: true,
  productionSpecs: DEFAULT_PRODUCTION_SPECS.map((item) => ({ ...item })),
  heroEyebrow: '',
  heroTagline: '',
  heroSubtitle: '',
  heroScrim: 'default',
  heroBackgroundImage: '',
  heroPageImage: '',
  heroCoverImage: '',
};

function formatErrorMessage(err: unknown, fallback: string): string {
  return formatSafeErrorMessage(err, fallback, { includePath: true });
}

/** Mirrors the clean-up done on save, so an address is rejected here instead of vanishing there. */
function isUsableImage(raw: string): boolean {
  return !raw.trim() || Boolean(sanitizeImageUrl(raw));
}

function isUsableLink(raw: string): boolean {
  return !raw.trim() || Boolean(sanitizeExternalHttpUrl(raw));
}

interface NewsFormState {
  title: string;
  publishedDate: string;
  summary: string;
  coverImage: string;
  markdownContent: string;
  isPublished: boolean;
}

const EMPTY_NEWS_FORM: NewsFormState = {
  title: '',
  publishedDate: new Date().toISOString().slice(0, 10),
  summary: '',
  coverImage: '',
  markdownContent: `## New Release Announcement\n\nWrite your release dispatch in **Markdown** here.\n\n### Highlights\n- Edition format and archival paper details\n- Link directly to [All Editions](/books)\n`,
  isPublished: true,
};

export const AdminPortal: React.FC<AdminPortalProps> = ({
  currentUser,
  isAdmin,
  authLoading,
  products,
  canSeedCatalog,
  newsPosts,
  canSeedNews,
  storefrontSettings,
  settingsReady,
  onReloadSettings,
  initialTab = 'catalog',
  onSignInGoogle,
  onSignOut,
  onRefreshCatalog,
  onSeedCatalog,
  onRefreshNews,
  onSeedNews,
  onSettingsUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<
    'catalog' | 'carousel' | 'footer' | 'news' | 'terms' | 'users' | 'settings'
  >(initialTab);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM_STATE);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingHeroSlot, setUploadingHeroSlot] = useState<'background' | 'page' | 'cover' | null>(null);
  const [uploadingNewsImage, setUploadingNewsImage] = useState(false);
  const coverFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const heroBgInputRef = React.useRef<HTMLInputElement | null>(null);
  const heroPageInputRef = React.useRef<HTMLInputElement | null>(null);
  const heroCoverInputRef = React.useRef<HTMLInputElement | null>(null);
  const newsCoverInputRef = React.useRef<HTMLInputElement | null>(null);
  const [saving, setSaving] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Markdown News Editor state
  const [newsEditingId, setNewsEditingId] = useState<string | null>(null);
  const [newsFormOpen, setNewsFormOpen] = useState(false);
  const [newsForm, setNewsForm] = useState<NewsFormState>(EMPTY_NEWS_FORM);
  const [newsEditorMode, setNewsEditorMode] = useState<'split' | 'write' | 'preview'>('split');
  const [savingNews, setSavingNews] = useState(false);
  const [seedingNews, setSeedingNews] = useState(false);
  const [confirmDeleteNewsId, setConfirmDeleteNewsId] = useState<string | null>(null);
  const markdownTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const [termsEditorMode, setTermsEditorMode] = useState<'split' | 'write' | 'preview'>('split');
  const termsTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  const [usersList, setUsersList] = useState<UserAccount[]>([]);
  const [adminsList, setAdminsList] = useState<AdminRecord[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [manualAdminUid, setManualAdminUid] = useState('');
  const [manualAdminEmail, setManualAdminEmail] = useState('');
  const [roleUpdatingUid, setRoleUpdatingUid] = useState<string | null>(null);

  const [carouselDraftIds, setCarouselDraftIds] = useState<string[]>(
    storefrontSettings.carouselBookIds || []
  );
  const [savingAll, setSavingAll] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [diagnosing, setDiagnosing] = useState(false);
  const [writeDiagnostic, setWriteDiagnostic] = useState<StorefrontWriteDiagnostic | null>(null);
  const skipNextDraftSyncRef = React.useRef(false);

  const [settingsForm, setSettingsForm] = useState<Omit<StorefrontSettings, 'updatedAt'>>({
    directBagEnabled: false,
    amazonEnabled: storefrontSettings.amazonEnabled,
    amazonLabel: storefrontSettings.amazonLabel,
    amazonUrlTemplate: storefrontSettings.amazonUrlTemplate,
    secondaryEnabled: storefrontSettings.secondaryEnabled,
    secondaryLabel: storefrontSettings.secondaryLabel,
    secondaryUrlTemplate: storefrontSettings.secondaryUrlTemplate,
    contactEmail: storefrontSettings.contactEmail,
    instagramEnabled: storefrontSettings.instagramEnabled,
    instagramUrl: storefrontSettings.instagramUrl,
    twitterEnabled: storefrontSettings.twitterEnabled,
    twitterUrl: storefrontSettings.twitterUrl,
    youtubeEnabled: storefrontSettings.youtubeEnabled,
    youtubeUrl: storefrontSettings.youtubeUrl,
    facebookEnabled: storefrontSettings.facebookEnabled,
    facebookUrl: storefrontSettings.facebookUrl,
    linkedinEnabled: storefrontSettings.linkedinEnabled,
    linkedinUrl: storefrontSettings.linkedinUrl,
    threadsEnabled: storefrontSettings.threadsEnabled,
    threadsUrl: storefrontSettings.threadsUrl,
    tiktokEnabled: storefrontSettings.tiktokEnabled,
    tiktokUrl: storefrontSettings.tiktokUrl,
    pinterestEnabled: storefrontSettings.pinterestEnabled,
    pinterestUrl: storefrontSettings.pinterestUrl,
    mastodonEnabled: storefrontSettings.mastodonEnabled,
    mastodonUrl: storefrontSettings.mastodonUrl,
    heroStyle: storefrontSettings.heroStyle,
    heroScrim: storefrontSettings.heroScrim,
    heroExploreLabel: storefrontSettings.heroExploreLabel,
    heroExploreAction: storefrontSettings.heroExploreAction,
    heroShowAuthorBtn: storefrontSettings.heroShowAuthorBtn,
    heroAuthorBtnLabel: storefrontSettings.heroAuthorBtnLabel,
    heroShowMoreBtn: storefrontSettings.heroShowMoreBtn,
    heroMoreBtnLabel:
      !storefrontSettings.heroMoreBtnLabel ||
      storefrontSettings.heroMoreBtnLabel === 'More Publications'
        ? 'Buy Book'
        : storefrontSettings.heroMoreBtnLabel,
    heroShowMeta: storefrontSettings.heroShowMeta,
    heroShowDescription: storefrontSettings.heroShowDescription,
    carouselBookIds: storefrontSettings.carouselBookIds || [],
    homeCategoryOrder: storefrontSettings.homeCategoryOrder || [],
    homeNewsletterEnabled: storefrontSettings.homeNewsletterEnabled,
    homeNewsletterEyebrow: storefrontSettings.homeNewsletterEyebrow,
    homeNewsletterTitle: storefrontSettings.homeNewsletterTitle,
    homeNewsletterDescription: storefrontSettings.homeNewsletterDescription,
    homeNewsletterCtaLabel: storefrontSettings.homeNewsletterCtaLabel,
    homeNewsletterNewsId: storefrontSettings.homeNewsletterNewsId,
    homeNewsletterPosition: storefrontSettings.homeNewsletterPosition,
    footerBrandTitle: storefrontSettings.footerBrandTitle,
    footerTagline: storefrontSettings.footerTagline,
    footerShowNav: storefrontSettings.footerShowNav,
    footerNavLinks: (storefrontSettings.footerNavLinks || DEFAULT_FOOTER_NAV_LINKS).map((item) => ({
      ...item,
    })),
    footerShowColumns: storefrontSettings.footerShowColumns,
    footerColumns: (storefrontSettings.footerColumns || DEFAULT_FOOTER_COLUMNS).map((item) => ({
      ...item,
    })),
    footerShowSocial: storefrontSettings.footerShowSocial,
    footerCopyright: storefrontSettings.footerCopyright,
    termsEnabled: storefrontSettings.termsEnabled,
    termsRequiredForNewUsers: storefrontSettings.termsRequiredForNewUsers,
    termsTitle: storefrontSettings.termsTitle,
    termsContent: storefrontSettings.termsContent,
    termsVersion: storefrontSettings.termsVersion,
    termsUpdatedDate: storefrontSettings.termsUpdatedDate,
  });

  const hasUnsavedStorefrontChanges = useMemo(() => {
    const savedCarousel = JSON.stringify(storefrontSettings.carouselBookIds || []);
    const draftCarousel = JSON.stringify(carouselDraftIds || []);
    if (savedCarousel !== draftCarousel) return true;

    const savedOrder = JSON.stringify(storefrontSettings.homeCategoryOrder || []);
    const draftOrder = JSON.stringify(settingsForm.homeCategoryOrder || []);
    if (savedOrder !== draftOrder) return true;

    const savedFooterNav = JSON.stringify(storefrontSettings.footerNavLinks || []);
    const draftFooterNav = JSON.stringify(settingsForm.footerNavLinks || []);
    if (savedFooterNav !== draftFooterNav) return true;

    const savedFooterCols = JSON.stringify(storefrontSettings.footerColumns || []);
    const draftFooterCols = JSON.stringify(settingsForm.footerColumns || []);
    if (savedFooterCols !== draftFooterCols) return true;

    const compareKeys: Array<
      keyof Omit<
        StorefrontSettings,
        | 'updatedAt'
        | 'carouselBookIds'
        | 'homeCategoryOrder'
        | 'footerNavLinks'
        | 'footerColumns'
      >
    > = [
      'amazonEnabled',
      'amazonLabel',
      'amazonUrlTemplate',
      'secondaryEnabled',
      'secondaryLabel',
      'secondaryUrlTemplate',
      'contactEmail',
      'instagramEnabled',
      'instagramUrl',
      'twitterEnabled',
      'twitterUrl',
      'youtubeEnabled',
      'youtubeUrl',
      'facebookEnabled',
      'facebookUrl',
      'linkedinEnabled',
      'linkedinUrl',
      'threadsEnabled',
      'threadsUrl',
      'tiktokEnabled',
      'tiktokUrl',
      'pinterestEnabled',
      'pinterestUrl',
      'mastodonEnabled',
      'mastodonUrl',
      'heroStyle',
      'heroScrim',
      'heroExploreLabel',
      'heroExploreAction',
      'heroShowAuthorBtn',
      'heroAuthorBtnLabel',
      'heroShowMoreBtn',
      'heroMoreBtnLabel',
      'heroShowMeta',
      'heroShowDescription',
      'homeNewsletterEnabled',
      'homeNewsletterEyebrow',
      'homeNewsletterTitle',
      'homeNewsletterDescription',
      'homeNewsletterCtaLabel',
      'homeNewsletterNewsId',
      'homeNewsletterPosition',
      'footerBrandTitle',
      'footerTagline',
      'footerShowNav',
      'footerShowColumns',
      'footerShowSocial',
      'footerCopyright',
      'termsEnabled',
      'termsRequiredForNewUsers',
      'termsTitle',
      'termsContent',
      'termsVersion',
      'termsUpdatedDate',
    ];

    return compareKeys.some((key) => settingsForm[key] !== storefrontSettings[key]);
  }, [settingsForm, carouselDraftIds, storefrontSettings]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (skipNextDraftSyncRef.current) {
      skipNextDraftSyncRef.current = false;
      setSettingsForm((prev) => ({
        ...prev,
        homeCategoryOrder: storefrontSettings.homeCategoryOrder || [],
      }));
      return;
    }
    setCarouselDraftIds(storefrontSettings.carouselBookIds || []);
    setSettingsForm({
      directBagEnabled: false,
      amazonEnabled: storefrontSettings.amazonEnabled,
      amazonLabel: storefrontSettings.amazonLabel,
      amazonUrlTemplate: storefrontSettings.amazonUrlTemplate,
      secondaryEnabled: storefrontSettings.secondaryEnabled,
      secondaryLabel: storefrontSettings.secondaryLabel,
      secondaryUrlTemplate: storefrontSettings.secondaryUrlTemplate,
      contactEmail: storefrontSettings.contactEmail,
      instagramEnabled: storefrontSettings.instagramEnabled,
      instagramUrl: storefrontSettings.instagramUrl,
      twitterEnabled: storefrontSettings.twitterEnabled,
      twitterUrl: storefrontSettings.twitterUrl,
      youtubeEnabled: storefrontSettings.youtubeEnabled,
      youtubeUrl: storefrontSettings.youtubeUrl,
      facebookEnabled: storefrontSettings.facebookEnabled,
      facebookUrl: storefrontSettings.facebookUrl,
      linkedinEnabled: storefrontSettings.linkedinEnabled,
      linkedinUrl: storefrontSettings.linkedinUrl,
      threadsEnabled: storefrontSettings.threadsEnabled,
      threadsUrl: storefrontSettings.threadsUrl,
      tiktokEnabled: storefrontSettings.tiktokEnabled,
      tiktokUrl: storefrontSettings.tiktokUrl,
      pinterestEnabled: storefrontSettings.pinterestEnabled,
      pinterestUrl: storefrontSettings.pinterestUrl,
      mastodonEnabled: storefrontSettings.mastodonEnabled,
      mastodonUrl: storefrontSettings.mastodonUrl,
      heroStyle: storefrontSettings.heroStyle,
      heroScrim: storefrontSettings.heroScrim,
      heroExploreLabel: storefrontSettings.heroExploreLabel,
      heroExploreAction: storefrontSettings.heroExploreAction,
      heroShowAuthorBtn: storefrontSettings.heroShowAuthorBtn,
      heroAuthorBtnLabel: storefrontSettings.heroAuthorBtnLabel,
      heroShowMoreBtn: storefrontSettings.heroShowMoreBtn,
      heroMoreBtnLabel:
        !storefrontSettings.heroMoreBtnLabel ||
        storefrontSettings.heroMoreBtnLabel === 'More Publications'
          ? 'Buy Book'
          : storefrontSettings.heroMoreBtnLabel,
      heroShowMeta: storefrontSettings.heroShowMeta,
      heroShowDescription: storefrontSettings.heroShowDescription,
      carouselBookIds: storefrontSettings.carouselBookIds || [],
      homeCategoryOrder: storefrontSettings.homeCategoryOrder || [],
      homeNewsletterEnabled: storefrontSettings.homeNewsletterEnabled,
      homeNewsletterEyebrow: storefrontSettings.homeNewsletterEyebrow,
      homeNewsletterTitle: storefrontSettings.homeNewsletterTitle,
      homeNewsletterDescription: storefrontSettings.homeNewsletterDescription,
      homeNewsletterCtaLabel: storefrontSettings.homeNewsletterCtaLabel,
      homeNewsletterNewsId: storefrontSettings.homeNewsletterNewsId,
      homeNewsletterPosition: storefrontSettings.homeNewsletterPosition,
      footerBrandTitle: storefrontSettings.footerBrandTitle,
      footerTagline: storefrontSettings.footerTagline,
      footerShowNav: storefrontSettings.footerShowNav,
      footerNavLinks: (storefrontSettings.footerNavLinks || DEFAULT_FOOTER_NAV_LINKS).map(
        (item) => ({ ...item })
      ),
      footerShowColumns: storefrontSettings.footerShowColumns,
      footerColumns: (storefrontSettings.footerColumns || DEFAULT_FOOTER_COLUMNS).map(
        (item) => ({ ...item })
      ),
      footerShowSocial: storefrontSettings.footerShowSocial,
      footerCopyright: storefrontSettings.footerCopyright,
      termsEnabled: storefrontSettings.termsEnabled,
      termsRequiredForNewUsers: storefrontSettings.termsRequiredForNewUsers,
      termsTitle: storefrontSettings.termsTitle,
      termsContent: storefrontSettings.termsContent,
      termsVersion: storefrontSettings.termsVersion,
      termsUpdatedDate: storefrontSettings.termsUpdatedDate,
    });
  }, [storefrontSettings]);

  const suggestedCategories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const p of products) {
      if (p.category && p.category.trim()) {
        set.add(p.category.trim());
      }
    }
    return Array.from(set);
  }, [products]);

  const orderedHomeCategories = useMemo(() => {
    const categoryCounts = new Map<string, { label: string; active: number; total: number }>();
    for (const p of products) {
      const raw = (p.category || '').trim();
      if (!raw) continue;
      const key = raw.toLowerCase();
      const existing = categoryCounts.get(key);
      if (existing) {
        existing.total += 1;
        if (p.isActive) existing.active += 1;
      } else {
        categoryCounts.set(key, {
          label: raw,
          active: p.isActive ? 1 : 0,
          total: 1,
        });
      }
    }
    if (categoryCounts.size === 0) {
      for (const cat of DEFAULT_CATEGORIES) {
        categoryCounts.set(cat.toLowerCase(), { label: cat, active: 0, total: 0 });
      }
    }
    const allEntries = Array.from(categoryCounts.values());
    const order = settingsForm.homeCategoryOrder || [];
    if (order.length === 0) return allEntries;

    const rank = new Map<string, number>();
    order.forEach((c, idx) => {
      const key = c.trim().toLowerCase();
      if (key && !rank.has(key)) rank.set(key, idx);
    });

    return allEntries.sort((a, b) => {
      const ra = rank.get(a.label.toLowerCase());
      const rb = rank.get(b.label.toLowerCase());
      if (ra !== undefined && rb !== undefined) return ra - rb;
      if (ra !== undefined) return -1;
      if (rb !== undefined) return 1;
      return 0;
    });
  }, [products, settingsForm.homeCategoryOrder]);

  const loadUsersAndAdmins = async () => {
    setUsersLoading(true);
    try {
      const [uList, aList] = await Promise.all([fetchAllUsersAdmin(), fetchAllAdmins()]);
      setUsersList(uList);
      setAdminsList(aList);
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Could not load user accounts.'));
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin && activeTab === 'users') {
      void loadUsersAndAdmins();
    }
  }, [isAdmin, activeTab]);

  const handleToggleAdminRole = async (user: UserAccount, currentlyAdmin: boolean) => {
    setErrorMsg(null);
    setFeedback(null);
    setRoleUpdatingUid(user.uid);
    try {
      if (currentlyAdmin) {
        await revokeAdminRole(user.uid);
        setFeedback(`Revoked admin role for ${user.fullName} (${user.email}).`);
      } else {
        await assignAdminRole(user.uid, user.email);
        setFeedback(`Assigned admin role to ${user.fullName} (${user.email}).`);
      }
      await loadUsersAndAdmins();
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Failed to update admin role.'));
    } finally {
      setRoleUpdatingUid(null);
    }
  };

  const handleManualGrantAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    if (!manualAdminUid.trim() || !manualAdminEmail.trim()) {
      setErrorMsg('Both User UID and Email are required.');
      return;
    }
    setRoleUpdatingUid(manualAdminUid.trim());
    try {
      await assignAdminRole(manualAdminUid.trim(), manualAdminEmail.trim());
      setFeedback(`Granted admin role to ${manualAdminEmail.trim()}.`);
      setManualAdminUid('');
      setManualAdminEmail('');
      await loadUsersAndAdmins();
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Failed to grant admin role.'));
    } finally {
      setRoleUpdatingUid(null);
    }
  };

  const openCreateForm = () => {
    setEditingId(null);
    setSlugManuallyEdited(false);
    setForm({
      ...EMPTY_FORM_STATE,
      images: [],
      buyLinks: [],
      productionSpecs: DEFAULT_PRODUCTION_SPECS.map((item) => ({ ...item })),
    });
    setNewImageUrl('');
    setErrorMsg(null);
    setActiveTab('catalog');
    setFormOpen(true);
  };

  const openEditForm = (book: BookProduct) => {
    setEditingId(book.id);
    setSlugManuallyEdited(Boolean(book.slug));
    setForm({
      title: book.title,
      slug: book.slug || extractAsciiBookSlug(book.title),
      description: book.description,
      regularPriceStr: String(book.regularPrice || 48),
      offerPriceStr: String(book.offerPrice || 38),
      category: book.category,
      images: [...book.images],
      isActive: book.isActive,
      author: book.author || '',
      language: book.language || '',
      isbn: book.isbn || '',
      format: book.format || '',
      pagesStr: book.pages ? String(book.pages) : '',
      publicationYearStr: book.publicationYear ? String(book.publicationYear) : '',
      publisher: book.publisher || 'h1 Publishing',
      amazonUrl: book.amazonUrl || '',
      secondaryUrl: book.secondaryUrl || '',
      buyLinks: book.buyLinks ? book.buyLinks.map((item) => ({ ...item })) : [],
      showProductionSpecs: book.showProductionSpecs !== false,
      productionSpecs:
        book.productionSpecs !== undefined
          ? book.productionSpecs.map((item) => ({ ...item }))
          : DEFAULT_PRODUCTION_SPECS.map((item) => ({ ...item })),
      heroEyebrow: book.heroEyebrow || '',
      heroTagline: book.heroTagline || '',
      heroSubtitle: book.heroSubtitle || '',
      heroScrim: book.heroScrim || 'default',
      heroBackgroundImage: book.heroBackgroundImage || '',
      heroPageImage: book.heroPageImage || '',
      heroCoverImage: book.heroCoverImage || '',
    });
    setNewImageUrl('');
    setErrorMsg(null);
    setActiveTab('catalog');
    setFormOpen(true);
  };

  const handleUploadHeroLayerFile = async (
    slot: 'background' | 'page' | 'cover',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setUploadingHeroSlot(slot);
    try {
      const downloadUrl = await uploadBookCoverImage(file);
      setForm((prev) => ({
        ...prev,
        ...(slot === 'background' ? { heroBackgroundImage: downloadUrl } : {}),
        ...(slot === 'page' ? { heroPageImage: downloadUrl } : {}),
        ...(slot === 'cover' ? { heroCoverImage: downloadUrl } : {}),
      }));
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, `Failed to upload hero ${slot} image.`));
    } finally {
      setUploadingHeroSlot(null);
    }
  };

  const addImageToForm = (url: string, asCover = false) => {
    const trimmed = url.trim();
    if (!trimmed) return;
    if (trimmed.length > 2000) {
      setErrorMsg('Image URL must be 2,000 characters or fewer.');
      return;
    }
    if (!isUsableImage(trimmed)) {
      setErrorMsg('Image address must start with https:// or be an uploaded image.');
      return;
    }
    if (form.images.length >= 10) {
      setErrorMsg('Maximum 10 images allowed per product.');
      return;
    }
    setForm((prev) => ({
      ...prev,
      images: asCover ? [trimmed, ...prev.images] : [...prev.images, trimmed],
    }));
    setNewImageUrl('');
    setErrorMsg(null);
  };

  const handleUploadCoverFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (form.images.length >= 10) {
      setErrorMsg('Maximum 10 images allowed per product.');
      return;
    }
    setErrorMsg(null);
    setUploadingImage(true);
    try {
      const downloadUrl = await uploadBookCoverImage(file);
      addImageToForm(downloadUrl, form.images.length === 0);
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Failed to upload image file.'));
    } finally {
      setUploadingImage(false);
    }
  };

  const setImageAsCover = (idx: number) => {
    setForm((prev) => {
      if (idx <= 0 || idx >= prev.images.length) return prev;
      const next = [...prev.images];
      const [chosen] = next.splice(idx, 1);
      next.unshift(chosen);
      return { ...prev, images: next };
    });
  };

  const moveImageInForm = (idx: number, direction: -1 | 1) => {
    setForm((prev) => {
      const target = idx + direction;
      if (target < 0 || target >= prev.images.length) return prev;
      const next = [...prev.images];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return { ...prev, images: next };
    });
  };

  const removeImageFromForm = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);

    const resolvedCategory = form.category.trim();
    const regularPrice = Math.max(0.01, Number(form.regularPriceStr) || 48);
    const offerPrice = Math.max(0.01, Math.min(regularPrice, Number(form.offerPriceStr) || regularPrice));
    const parsedPages = form.pagesStr.trim() ? Math.round(Number(form.pagesStr)) : undefined;
    const parsedYear = form.publicationYearStr.trim()
      ? Math.round(Number(form.publicationYearStr))
      : undefined;
    const cleanedSlug = sanitizeBookSlug(form.slug);

    if (!form.title.trim()) {
      setErrorMsg('Book title is required.');
      return;
    }
    if (form.title.trim().length > 160) {
      setErrorMsg('Book title must be 160 characters or fewer.');
      return;
    }
    if (form.heroSubtitle.trim().length > 150) {
      setErrorMsg('Short description must be 150 characters or fewer.');
      return;
    }
    if (form.slug.trim() && !cleanedSlug) {
      setErrorMsg(
        'Book URL domain name must use English letters, numbers, or hyphens (e.g. malayalam-edition).'
      );
      return;
    }
    const slugOwner = findBookUsingSlug(products, cleanedSlug, editingId);
    if (slugOwner) {
      setErrorMsg(
        `"${slugOwner.title}" already uses the web link /books/${cleanedSlug}. Please choose a different one.`
      );
      return;
    }
    if (!form.description.trim()) {
      setErrorMsg('Book description is required.');
      return;
    }
    if (!resolvedCategory) {
      setErrorMsg('Please enter or select a category.');
      return;
    }
    if (resolvedCategory.length > 80) {
      setErrorMsg('Category name must be 80 characters or fewer.');
      return;
    }
    const fallbackCatalogImages = [
      form.heroCoverImage.trim(),
      form.heroBackgroundImage.trim(),
      form.heroPageImage.trim(),
    ].filter(Boolean);
    const resolvedImages =
      form.images.length > 0 ? form.images : fallbackCatalogImages.slice(0, 1);

    if (resolvedImages.length === 0) {
      setErrorMsg('Please upload or attach at least one cover or hero image.');
      return;
    }
    const invalidImageField = [
      ['Hero background', form.heroBackgroundImage],
      ['Hero book page', form.heroPageImage],
      ['Hero book cover', form.heroCoverImage],
    ].find(([, value]) => !isUsableImage(value));
    if (invalidImageField) {
      setErrorMsg(
        `${invalidImageField[0]} image address must start with https:// or be an uploaded image.`
      );
      return;
    }
    const invalidLink = [
      [settingsForm.amazonLabel.trim() || 'Amazon', form.amazonUrl],
      [settingsForm.secondaryLabel.trim() || 'Secondary retailer', form.secondaryUrl],
      ...form.buyLinks.map((item) => [item.label.trim() || 'Additional store', item.url]),
    ].find(([, value]) => !isUsableLink(value));
    if (invalidLink) {
      setErrorMsg(`The "${invalidLink[0]}" link is not a valid web address (https://...).`);
      return;
    }
    if (parsedPages !== undefined && (!Number.isInteger(parsedPages) || parsedPages < 1 || parsedPages > 10000)) {
      setErrorMsg('Pages must be a whole number between 1 and 10,000.');
      return;
    }
    if (parsedYear !== undefined && (!Number.isInteger(parsedYear) || parsedYear < 1800 || parsedYear > 2100)) {
      setErrorMsg('Publication year must be between 1800 and 2100.');
      return;
    }

    const cleanedProductionSpecs = form.productionSpecs
      .slice(0, 6)
      .map((item) => ({
        title: item.title.trim().slice(0, 120),
        detail: item.detail.trim().slice(0, 400),
      }))
      .filter((item) => item.title.length > 0 || item.detail.length > 0)
      .map((item) => ({
        title: item.title || 'Production Note',
        detail: item.detail,
      }));

    const cleanedBuyLinks = form.buyLinks
      .slice(0, 6)
      .map((item) => ({
        label: item.label.trim().slice(0, 80),
        url: item.url.trim().slice(0, 600),
      }))
      .filter((item) => item.url.length > 0)
      .map((item) => ({
        label: item.label || 'Buy Edition',
        url: item.url,
      }));

    const payload: ProductInput = {
      title: form.title.trim(),
      slug: cleanedSlug || undefined,
      description: form.description.trim(),
      regularPrice,
      offerPrice,
      category: resolvedCategory,
      images: resolvedImages,
      isActive: form.isActive,
      author: form.author.trim() || undefined,
      language: form.language.trim().slice(0, 40) || undefined,
      isbn: form.isbn.trim() || undefined,
      format: form.format.trim() || undefined,
      pages: parsedPages,
      publicationYear: parsedYear,
      publisher: form.publisher.trim() || 'h1 Publishing',
      amazonUrl: form.amazonUrl.trim() || undefined,
      secondaryUrl: form.secondaryUrl.trim() || undefined,
      buyLinks: cleanedBuyLinks,
      showProductionSpecs: form.showProductionSpecs,
      productionSpecs: cleanedProductionSpecs,
      heroEyebrow: form.heroEyebrow.trim() || undefined,
      heroTagline: form.heroTagline.trim() || undefined,
      heroSubtitle: form.heroSubtitle.trim().slice(0, 150) || undefined,
      heroScrim: form.heroScrim,
      heroBackgroundImage: form.heroBackgroundImage.trim() || undefined,
      heroPageImage: form.heroPageImage.trim() || undefined,
      heroCoverImage: form.heroCoverImage.trim() || undefined,
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateProduct(editingId, payload);
        setFeedback(`Updated "${payload.title}".`);
      } else {
        await createProduct(payload);
        setFeedback(`Published "${payload.title}" under "${payload.category}".`);
      }
      setFormOpen(false);
      await onRefreshCatalog();
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Failed to save publication.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (book: BookProduct) => {
    setErrorMsg(null);
    try {
      await updateProduct(book.id, {
        title: book.title,
        slug: book.slug,
        description: book.description,
        regularPrice: book.regularPrice,
        offerPrice: book.offerPrice,
        category: book.category,
        images: book.images,
        isActive: !book.isActive,
        author: book.author,
        language: book.language,
        isbn: book.isbn,
        format: book.format,
        pages: book.pages,
        publicationYear: book.publicationYear,
        publisher: book.publisher,
        amazonUrl: book.amazonUrl,
        secondaryUrl: book.secondaryUrl,
        buyLinks: book.buyLinks,
        showProductionSpecs: book.showProductionSpecs,
        productionSpecs: book.productionSpecs,
        heroEyebrow: book.heroEyebrow,
        heroTagline: book.heroTagline,
        heroSubtitle: book.heroSubtitle,
        heroScrim: book.heroScrim,
        heroBackgroundImage: book.heroBackgroundImage,
        heroPageImage: book.heroPageImage,
        heroCoverImage: book.heroCoverImage,
      });
      await onRefreshCatalog();
      setFeedback(
        `"${book.title}" marked as ${!book.isActive ? 'Active (Visible)' : 'Draft (Hidden)'}.`
      );
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Could not update product status.'));
    }
  };

  const handleDelete = async (id: string, title: string) => {
    setErrorMsg(null);
    try {
      await deleteProduct(id);
      // Remove the book's e-book pages too; the book itself is already gone if this fails
      await deleteEbook(id).catch((err) => console.warn('E-book cleanup failed:', err));
      setConfirmDeleteId(null);
      setFeedback(`Deleted "${title}" from catalog.`);
      await onRefreshCatalog();
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Could not delete product.'));
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    setErrorMsg(null);
    try {
      await onSeedCatalog();
      setFeedback('Starter catalog published to Firestore.');
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Could not seed starter catalog.'));
    } finally {
      setSeeding(false);
    }
  };

  const ensureSettingsReady = async (): Promise<boolean> => {
    if (settingsReady) return true;
    try {
      await onReloadSettings();
      setErrorMsg(
        'The latest saved settings have only just loaded, so nothing was saved. Please review them and save again.'
      );
    } catch {
      setErrorMsg(
        'Your current settings could not be loaded, so nothing was saved. Check your connection and try again.'
      );
    }
    return false;
  };

  const saveAllStorefront = async (overrides?: {
    carouselBookIds?: string[];
    homeCategoryOrder?: string[];
    successMessage?: string;
  }) => {
    setErrorMsg(null);
    setFeedback(null);
    setWriteDiagnostic(null);
    if (!(await ensureSettingsReady())) return;

    if (settingsForm.amazonEnabled && !settingsForm.amazonLabel.trim()) {
      setErrorMsg('Primary retailer button label is required when enabled.');
      return;
    }
    if (settingsForm.secondaryEnabled && !settingsForm.secondaryLabel.trim()) {
      setErrorMsg('Second retailer button label is required when enabled.');
      return;
    }
    const emailTrimmed = settingsForm.contactEmail.trim();
    if (emailTrimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      setErrorMsg('Please enter a valid contact email address or leave the field blank.');
      return;
    }
    if (!settingsForm.termsTitle.trim()) {
      setErrorMsg('Terms & Conditions title is required.');
      return;
    }
    if (!settingsForm.termsContent.trim()) {
      setErrorMsg('Terms & Conditions content cannot be empty.');
      return;
    }
    const parsedTermsVersion = Number(settingsForm.termsVersion);
    if (!Number.isInteger(parsedTermsVersion) || parsedTermsVersion < 1 || parsedTermsVersion > 10000) {
      setErrorMsg('Terms version must be a whole number between 1 and 10,000.');
      return;
    }

    setSavingAll(true);
    try {
      const saved = await saveStorefrontSettings({
        ...settingsForm,
        carouselBookIds: overrides?.carouselBookIds ?? carouselDraftIds,
        homeCategoryOrder: overrides?.homeCategoryOrder ?? settingsForm.homeCategoryOrder,
      });
      setCarouselDraftIds(saved.carouselBookIds);
      setSettingsForm((prev) => ({
        ...prev,
        carouselBookIds: saved.carouselBookIds,
        homeCategoryOrder: saved.homeCategoryOrder,
      }));
      onSettingsUpdated(saved);
      setFeedback(
        overrides?.successMessage ??
          'Saved all homepage, footer, carousel, and storefront settings.'
      );
    } catch (err) {
      if (err instanceof StorefrontSaveError) {
        setWriteDiagnostic(err.diagnostic);
      }
      setErrorMsg(formatErrorMessage(err, 'Failed to save changes.'));
    } finally {
      setSavingAll(false);
    }
  };

  const hasUnsavedCategoryOrder = useMemo(() => {
    const savedOrder = JSON.stringify(storefrontSettings.homeCategoryOrder || []);
    const draftOrder = JSON.stringify(settingsForm.homeCategoryOrder || []);
    return savedOrder !== draftOrder;
  }, [storefrontSettings.homeCategoryOrder, settingsForm.homeCategoryOrder]);

  const saveCategoryOrderOnly = async (
    nextOrder?: string[],
    successMessage = 'Homepage category order saved.'
  ) => {
    setErrorMsg(null);
    setFeedback(null);
    setWriteDiagnostic(null);
    if (!(await ensureSettingsReady())) return;

    const targetOrder = nextOrder ?? settingsForm.homeCategoryOrder;
    setSavingOrder(true);
    try {
      const saved = await saveHomeCategoryOrder(targetOrder, storefrontSettings);
      skipNextDraftSyncRef.current = true;
      setSettingsForm((prev) => ({
        ...prev,
        homeCategoryOrder: saved.homeCategoryOrder,
      }));
      onSettingsUpdated({
        ...storefrontSettings,
        homeCategoryOrder: saved.homeCategoryOrder,
        updatedAt: saved.updatedAt,
      });
      setFeedback(successMessage);
    } catch (err) {
      if (err instanceof StorefrontSaveError) {
        setWriteDiagnostic(err.diagnostic);
      }
      setErrorMsg(formatErrorMessage(err, 'Failed to save homepage category order.'));
    } finally {
      setSavingOrder(false);
    }
  };

  const handleRunWriteDiagnostics = async () => {
    setDiagnosing(true);
    try {
      const diag = await diagnoseStorefrontWriteAccess({
        ...settingsForm,
        carouselBookIds: carouselDraftIds,
      });
      setWriteDiagnostic(diag);
    } catch {
      // Diagnostic check failed gracefully
    } finally {
      setDiagnosing(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveAllStorefront();
  };

  const updateFooterColumn = (index: number, field: keyof FooterColumnItem, value: string) => {
    setSettingsForm((prev) => ({
      ...prev,
      footerColumns: prev.footerColumns.map((col, i) =>
        i === index ? { ...col, [field]: value } : col
      ),
    }));
  };

  const addFooterColumn = () => {
    setSettingsForm((prev) => {
      if (prev.footerColumns.length >= 4) return prev;
      return {
        ...prev,
        footerColumns: [
          ...prev.footerColumns,
          { heading: 'New Column', body: 'Add details, addresses, or editorial notes here.' },
        ],
      };
    });
  };

  const removeFooterColumn = (index: number) => {
    setSettingsForm((prev) => ({
      ...prev,
      footerColumns: prev.footerColumns.filter((_, i) => i !== index),
    }));
  };

  const moveFooterColumn = (index: number, direction: -1 | 1) => {
    setSettingsForm((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.footerColumns.length) return prev;
      const next = [...prev.footerColumns];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, footerColumns: next };
    });
  };

  const updateFooterNavLink = (
    index: number,
    field: keyof FooterNavLinkItem,
    value: string
  ) => {
    setSettingsForm((prev) => ({
      ...prev,
      footerNavLinks: prev.footerNavLinks.map((link, i) =>
        i === index ? { ...link, [field]: value } : link
      ),
    }));
  };

  const addFooterNavLink = () => {
    setSettingsForm((prev) => {
      if (prev.footerNavLinks.length >= 10) return prev;
      return {
        ...prev,
        footerNavLinks: [...prev.footerNavLinks, { label: 'New Link', target: 'books' }],
      };
    });
  };

  const removeFooterNavLink = (index: number) => {
    setSettingsForm((prev) => ({
      ...prev,
      footerNavLinks: prev.footerNavLinks.filter((_, i) => i !== index),
    }));
  };

  const moveFooterNavLink = (index: number, direction: -1 | 1) => {
    setSettingsForm((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.footerNavLinks.length) return prev;
      const next = [...prev.footerNavLinks];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, footerNavLinks: next };
    });
  };

  const toggleCarouselBook = (bookId: string) => {
    setCarouselDraftIds((prev) => {
      if (prev.includes(bookId)) {
        return prev.filter((id) => id !== bookId);
      }
      if (prev.length >= 10) {
        setErrorMsg('You can select up to 10 books for the home carousel.');
        return prev;
      }
      setErrorMsg(null);
      return [...prev, bookId];
    });
  };

  const moveCarouselBook = (index: number, direction: -1 | 1) => {
    setCarouselDraftIds((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const moveHomeCategory = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= orderedHomeCategories.length) return;
    const nextOrder = orderedHomeCategories.map((c) => c.label.trim());
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(target, 0, moved);
    setSettingsForm((prev) => ({
      ...prev,
      homeCategoryOrder: nextOrder,
    }));
  };

  const openCreateNewsForm = () => {
    setNewsEditingId(null);
    setNewsForm({
      ...EMPTY_NEWS_FORM,
      publishedDate: new Date().toISOString().slice(0, 10),
    });
    setErrorMsg(null);
    setActiveTab('news');
    setNewsFormOpen(true);
  };

  const openEditNewsForm = (post: NewsPost) => {
    setNewsEditingId(post.id);
    setNewsForm({
      title: post.title,
      publishedDate: post.publishedDate,
      summary: post.summary || '',
      coverImage: post.coverImage || '',
      markdownContent: post.markdownContent,
      isPublished: post.isPublished,
    });
    setErrorMsg(null);
    setActiveTab('news');
    setNewsFormOpen(true);
  };

  const handleUploadNewsCoverFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setUploadingNewsImage(true);
    try {
      const downloadUrl = await uploadBookCoverImage(file);
      setNewsForm((prev) => ({ ...prev, coverImage: downloadUrl }));
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Failed to upload news cover image.'));
    } finally {
      setUploadingNewsImage(false);
    }
  };

  const insertMarkdownSnippet = (before: string, after = '', placeholder = '') => {
    const el = markdownTextareaRef.current;
    if (!el) {
      setNewsForm((prev) => ({
        ...prev,
        markdownContent: `${prev.markdownContent}\n${before}${placeholder}${after}`,
      }));
      return;
    }
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const selected = el.value.slice(start, end) || placeholder;
    const updated =
      el.value.slice(0, start) + before + selected + after + el.value.slice(end);
    setNewsForm((prev) => ({ ...prev, markdownContent: updated }));
    window.requestAnimationFrame(() => {
      el.focus();
      const cursor = start + before.length + selected.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const insertTermsMarkdownSnippet = (before: string, after = '', placeholder = '') => {
    const el = termsTextareaRef.current;
    if (!el) {
      setSettingsForm((prev) => ({
        ...prev,
        termsContent: `${prev.termsContent}\n${before}${placeholder}${after}`,
      }));
      return;
    }
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const selected = el.value.slice(start, end) || placeholder;
    const updated =
      el.value.slice(0, start) + before + selected + after + el.value.slice(end);
    setSettingsForm((prev) => ({ ...prev, termsContent: updated }));
    window.requestAnimationFrame(() => {
      el.focus();
      const cursor = start + before.length + selected.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleSaveNews = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);

    if (!newsForm.title.trim()) {
      setErrorMsg('Release headline is required.');
      return;
    }
    if (!newsForm.markdownContent.trim()) {
      setErrorMsg('Markdown content is required.');
      return;
    }
    if (!isUsableImage(newsForm.coverImage)) {
      setErrorMsg('Cover image address must start with https:// or be an uploaded image.');
      return;
    }

    const payload: NewsPostInput = {
      title: newsForm.title.trim(),
      publishedDate: newsForm.publishedDate.trim() || new Date().toISOString().slice(0, 10),
      summary: newsForm.summary.trim() || undefined,
      coverImage: newsForm.coverImage.trim() || undefined,
      markdownContent: newsForm.markdownContent.trim(),
      isPublished: newsForm.isPublished,
    };

    setSavingNews(true);
    try {
      if (newsEditingId) {
        await updateNewsPost(newsEditingId, payload);
        setFeedback(`Updated release post "${payload.title}".`);
      } else {
        await createNewsPost(payload);
        setFeedback(`Published release post "${payload.title}".`);
      }
      setNewsFormOpen(false);
      await onRefreshNews();
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Failed to save news post.'));
    } finally {
      setSavingNews(false);
    }
  };

  const handleToggleNewsPublished = async (post: NewsPost) => {
    setErrorMsg(null);
    try {
      await updateNewsPost(post.id, {
        title: post.title,
        publishedDate: post.publishedDate,
        summary: post.summary,
        coverImage: post.coverImage,
        markdownContent: post.markdownContent,
        isPublished: !post.isPublished,
      });
      await onRefreshNews();
      setFeedback(
        `"${post.title}" marked as ${!post.isPublished ? 'Published' : 'Draft'}.`
      );
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Could not update news post status.'));
    }
  };

  const handleDeleteNews = async (id: string, title: string) => {
    setErrorMsg(null);
    try {
      await deleteNewsPost(id);
      setConfirmDeleteNewsId(null);
      setFeedback(`Deleted news post "${title}".`);
      await onRefreshNews();
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Could not delete news post.'));
    }
  };

  const handleSeedNews = async () => {
    setSeedingNews(true);
    setErrorMsg(null);
    try {
      await onSeedNews();
      setFeedback('Starter news dispatches published to Firestore.');
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Could not seed starter news.'));
    } finally {
      setSeedingNews(false);
    }
  };

  if (authLoading) {
    return (
      <main className="max-w-[1280px] mx-auto px-4 sm:px-8 py-16">
        <div className="max-w-md mx-auto bg-white border border-[#E5E1D8] rounded-xl p-8 text-center">
          <p className="text-sm text-[#6B665D]">Verifying administrator session...</p>
        </div>
      </main>
    );
  }

  const handleAdminSignIn = async () => {
    if (signingIn) return;
    setErrorMsg(null);
    setSigningIn(true);
    try {
      await onSignInGoogle();
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Google Sign-In could not be completed.'));
    } finally {
      setSigningIn(false);
    }
  };

  if (!currentUser) {
    return (
      <main className="max-w-[1280px] mx-auto px-4 sm:px-8 py-16">
        <div className="max-w-md mx-auto bg-white border border-[#E5E1D8] rounded-xl p-8 space-y-5 text-center">
          <h1 className="font-serif text-2xl font-semibold text-[#161615]">
            h1 Publishing Admin Desk
          </h1>
          <p className="text-sm text-[#5A5751] leading-relaxed">
            Sign in with your authorized Google account to add, edit, archive, or remove editions from the catalog.
          </p>
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FDF2F0] border border-[#EBC5BE] text-xs text-[#9F3120] text-left"
            >
              {errorMsg}
            </div>
          )}
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleAdminSignIn()}
            className="w-full py-2.5 px-4 text-sm font-medium bg-[#161615] hover:bg-[#2A2A28] disabled:opacity-60 text-white rounded-lg transition-colors cursor-pointer"
          >
            {signingIn ? 'Opening Google Sign-In...' : 'Sign in with Google'}
          </button>
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="max-w-[1280px] mx-auto px-4 sm:px-8 py-16">
        <div className="max-w-lg mx-auto bg-white border border-[#E5E1D8] rounded-xl p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-[#B83B28]">
            <ShieldAlert className="w-5 h-5" />
            <h1 className="font-serif text-xl font-semibold text-[#161615]">
              Administrator Access Required
            </h1>
          </div>
          <p className="text-sm text-[#5A5751] leading-relaxed">
            Signed in as <span className="font-mono text-[#161615]">{currentUser.email}</span>. This account does not hold catalog management permissions.
          </p>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[1280px] mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-8">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E1D8] pb-6">
        <div className="space-y-1">
          <p className="text-xs text-[#6B665D]">
            Signed in as <span className="font-mono text-[#161615]">{currentUser.email}</span>
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#161615]">
            Catalog &amp; Press Administration
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {canSeedCatalog && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#F3F1EC] border border-[#D8D3C8] text-[#161615] rounded-lg hover:bg-[#E7E3D8] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{seeding ? 'Publishing...' : 'Seed Starter Catalog'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={savingAll}
            onClick={() => void saveAllStorefront()}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
              hasUnsavedStorefrontChanges
                ? 'bg-[#161615] hover:bg-[#B83B28] text-white'
                : 'bg-[#F3F1EC] border border-[#D8D3C8] hover:bg-[#E7E3D8] text-[#161615]'
            }`}
          >
            <Check className="w-4 h-4" />
            <span>
              {savingAll
                ? 'Saving All...'
                : hasUnsavedStorefrontChanges
                ? 'Save All Changes'
                : 'Saved'}
            </span>
          </button>

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#B83B28] hover:bg-[#9F3120] text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium border border-[#D8D3C8] bg-white text-[#161615] rounded-lg hover:bg-[#F3F1EC] transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE5] rounded-lg w-fit max-w-full overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab('catalog')}
          className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'catalog'
              ? 'bg-white text-[#161615] shadow-xs'
              : 'text-[#5A5751] hover:text-[#161615]'
          }`}
        >
          Products ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('carousel')}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'carousel'
              ? 'bg-white text-[#161615] shadow-xs'
              : 'text-[#5A5751] hover:text-[#161615]'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>Home Page</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('footer')}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'footer'
              ? 'bg-white text-[#161615] shadow-xs'
              : 'text-[#5A5751] hover:text-[#161615]'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Footer</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('news')}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'news'
              ? 'bg-white text-[#161615] shadow-xs'
              : 'text-[#5A5751] hover:text-[#161615]'
          }`}
        >
          <Newspaper className="w-3.5 h-3.5" />
          <span>News ({newsPosts.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('terms')}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'terms'
              ? 'bg-white text-[#161615] shadow-xs'
              : 'text-[#5A5751] hover:text-[#161615]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Terms</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'users'
              ? 'bg-white text-[#161615] shadow-xs'
              : 'text-[#5A5751] hover:text-[#161615]'
          }`}
        >
          Users &amp; Roles
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'settings'
              ? 'bg-white text-[#161615] shadow-xs'
              : 'text-[#5A5751] hover:text-[#161615]'
          }`}
        >
          <SettingsIcon className="w-3.5 h-3.5" />
          <span>Settings</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-lg bg-[#EDF6F0] border border-[#C2E0CE] text-sm text-[#1E6B47] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-lg bg-[#FDF2F0] border border-[#EBC5BE] text-sm text-[#9F3120] space-y-2.5"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
            <p className="font-medium leading-snug">{errorMsg}</p>
            <div className="flex items-center gap-3 shrink-0">
              {errorMsg.toLowerCase().includes('permission') && (
                <button
                  type="button"
                  disabled={diagnosing}
                  onClick={() => void handleRunWriteDiagnostics()}
                  className="text-xs font-medium underline hover:text-[#7D2417] cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {diagnosing ? 'Checking...' : 'Check Permissions'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setWriteDiagnostic(null);
                }}
                className="text-xs underline hover:text-[#7D2417] cursor-pointer whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          </div>
          {writeDiagnostic && (
            <div className="rounded-md bg-white/80 border border-[#EBC5BE] px-3 py-2 text-[11px] text-[#5A5751] space-y-1">
              <p className="font-semibold text-[#7D2417]">
                Write Diagnostic ({writeDiagnostic.source} · {writeDiagnostic.operation} on{' '}
                <span className="font-mono">{writeDiagnostic.path}</span>)
              </p>
              <p>{writeDiagnostic.message}</p>
              {writeDiagnostic.failingField && (
                <p>
                  Failing field:{' '}
                  <span className="font-mono font-semibold text-[#161615]">
                    {writeDiagnostic.failingField}
                  </span>
                </p>
              )}
              <p className="font-mono text-[10px] text-[#6B665D] break-all">
                email={writeDiagnostic.authEmail ?? 'none'} · verified=
                {String(writeDiagnostic.emailVerified ?? false)} · token_verified=
                {String(writeDiagnostic.claimEmailVerified ?? 'unknown')} · provider=
                {writeDiagnostic.providerId ?? 'unknown'} · token_refreshed=
                {String(writeDiagnostic.tokenRefreshed ?? false)} · admin_list=
                {String(writeDiagnostic.isBootstrappedAdmin ?? false)}
                {writeDiagnostic.docExists !== null && writeDiagnostic.docExists !== undefined
                  ? ` · doc_exists=${String(writeDiagnostic.docExists)}`
                  : ''}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Book Panel */}
      {formOpen && activeTab === 'catalog' && (
        <form
          onSubmit={handleSaveProduct}
          className="bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-8"
        >
          <div className="flex items-center justify-between border-b border-[#ECE8DF] pb-4">
            <h2 className="font-serif text-2xl font-semibold text-[#161615]">
              {editingId ? 'Edit Book' : 'Add New Book'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Cancel editing"
              className="w-9 h-9 rounded-lg border border-[#E5E1D8] flex items-center justify-center text-[#5A5751] hover:text-[#161615] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 1. HERO BANNER (Top of Book Page — Title & Author First, Hero Fields Underneath in Visual Order) */}
          <div className="space-y-5">
            <div className="space-y-0.5">
              <h3 className="font-serif text-xl font-semibold text-[#161615]">
                Hero Banner
              </h3>
              <p className="text-xs text-[#6B665D]">
                Controls the full-screen opening banner of this book&apos;s page, ordered from top to bottom as readers see it.
              </p>
            </div>

            {/* Title & Author First */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="prod-title" className="block text-xs font-medium text-[#45423D]">
                    Book Title (English or any language, e.g. Malayalam) *
                  </label>
                  <span
                    className={`text-[11px] font-mono tabular-nums ${
                      form.title.trim().length > SEO_TITLE_MAX_LENGTH
                        ? 'text-amber-700 font-semibold'
                        : 'text-[#736E65]'
                    }`}
                  >
                    {form.title.trim().length} / {SEO_TITLE_MAX_LENGTH} SEO
                  </span>
                </div>
                <input
                  id="prod-title"
                  type="text"
                  required
                  maxLength={160}
                  value={form.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      title: nextTitle,
                      slug:
                        !editingId && !slugManuallyEdited
                          ? extractAsciiBookSlug(nextTitle)
                          : prev.slug,
                    }));
                  }}
                  placeholder="e.g. Architecture of Light or ആരാച്ചാർ"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                />
                {form.title.trim().length > SEO_TITLE_MAX_LENGTH && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 leading-snug">
                    Longer titles are allowed on the page, but search engines and SEO title tags cut off past {SEO_TITLE_MAX_LENGTH} characters. Trimmed SEO preview:{' '}
                    <span className="font-medium">&ldquo;{trimSeoTitle(form.title, SEO_TITLE_MAX_LENGTH)}&rdquo;</span>
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prod-author" className="block text-xs font-medium text-[#45423D]">
                  Author
                </label>
                <input
                  id="prod-author"
                  type="text"
                  value={form.author}
                  onChange={(e) => setForm({ ...form, author: e.target.value })}
                  placeholder="e.g. Marcus Weber"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                />
              </div>
            </div>

            {/* Hero Fields Underneath in Visual Hero Order */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="prod-hero-eyebrow" className="block text-xs font-medium text-[#45423D]">
                  Top Label{' '}
                  <span className="font-normal text-[#736E65]">(Optional line above the book title)</span>
                </label>
                <input
                  id="prod-hero-eyebrow"
                  type="text"
                  maxLength={160}
                  value={form.heroEyebrow}
                  onChange={(e) => setForm({ ...form, heroEyebrow: e.target.value })}
                  placeholder="e.g. Autumn Series · First Printing"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prod-hero-scrim" className="block text-xs font-medium text-[#45423D]">
                  Background Darkness{' '}
                  <span className="font-normal text-[#736E65]">(Improves text readability over artwork)</span>
                </label>
                <select
                  id="prod-hero-scrim"
                  value={form.heroScrim}
                  onChange={(e) =>
                    setForm({ ...form, heroScrim: e.target.value as BookHeroScrimOption })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                >
                  <option value="default">Use Site Default</option>
                  <option value="light">Light Overlay (Brighter Artwork)</option>
                  <option value="balanced">Balanced Contrast</option>
                  <option value="deep">Deep Contrast (Darkest Overlay)</option>
                </select>
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label htmlFor="prod-hero-tagline" className="block text-xs font-medium text-[#45423D]">
                  Hero Tagline{' '}
                  <span className="font-normal text-[#736E65]">(Shown right after Author and before Short Description)</span>
                </label>
                <input
                  id="prod-hero-tagline"
                  type="text"
                  maxLength={240}
                  value={form.heroTagline}
                  onChange={(e) => setForm({ ...form, heroTagline: e.target.value })}
                  placeholder="e.g. A luminous meditation on memory, migration, and civic light."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="prod-hero-subtitle" className="block text-xs font-medium text-[#45423D]">
                    Short Description{' '}
                    <span className="font-normal text-[#736E65]">(Max 150 chars, supports **bold** &amp; *italic*)</span>
                  </label>
                  <span
                    className={`text-[11px] font-mono tabular-nums ${
                      form.heroSubtitle.length >= 140 ? 'text-amber-700 font-semibold' : 'text-[#736E65]'
                    }`}
                  >
                    {form.heroSubtitle.length} / 150
                  </span>
                </div>
                <textarea
                  id="prod-hero-subtitle"
                  rows={2}
                  maxLength={150}
                  value={form.heroSubtitle}
                  onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value.slice(0, 150) })}
                  placeholder="Concise hook shown on the Hero Banner (up to 150 characters); write the full book overview in Long Description below..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                />
              </div>
            </div>

            {/* 3-Element Hero Banner Visuals with Non-Enforced Optimal Dimensions */}
            <div className="space-y-3 pt-1">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#161615]">
                  Hero Banner Images (Upload Separately)
                </p>
                <p className="text-xs text-[#6B665D]">
                  Suggested pixel dimensions give the sharpest proportions across desktop and mobile screens—any image size is accepted.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Element 1: Hero Background */}
                <div className="p-3.5 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#161615]">
                      1. Hero Background
                    </span>
                    {form.heroBackgroundImage && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, heroBackgroundImage: '' })}
                        className="text-[11px] font-medium text-[#736E65] hover:text-[#B83B28] cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="aspect-[16/9] rounded-lg overflow-hidden border border-[#E5E1D8] bg-[#EFECE5] flex items-center justify-center">
                    {form.heroBackgroundImage ? (
                      <BookImage
                        src={form.heroBackgroundImage}
                        alt="Hero background preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[11px] text-[#736E65] px-3 text-center">
                        Full-bleed scene / tabletop backdrop
                      </span>
                    )}
                  </div>
                  <input
                    ref={heroBgInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                    onChange={(e) => void handleUploadHeroLayerFile('background', e)}
                    className="sr-only"
                    aria-label="Upload hero background image"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={uploadingHeroSlot === 'background'}
                      onClick={() => heroBgInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg cursor-pointer shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingHeroSlot === 'background' ? 'Uploading...' : 'Upload'}</span>
                    </button>
                    <input
                      type="text"
                      inputMode="url"
                      maxLength={2000}
                      value={form.heroBackgroundImage}
                      onChange={(e) => setForm({ ...form, heroBackgroundImage: e.target.value })}
                      placeholder="Or paste URL..."
                      className="min-w-0 flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                    />
                  </div>
                  <p className="text-[11px] font-mono tabular-nums text-[#6B665D]">
                    Best size: 1920 × 1080 px (16:9 landscape)
                  </p>
                </div>

                {/* Element 2: Open Book Page (Transparent PNG) */}
                <div className="p-3.5 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#161615]">
                      2. Book Page (Transparent PNG)
                    </span>
                    {form.heroPageImage && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, heroPageImage: '' })}
                        className="text-[11px] font-medium text-[#736E65] hover:text-[#B83B28] cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="aspect-[16/9] rounded-lg overflow-hidden border border-[#E5E1D8] bg-[radial-gradient(#dcd7cc_1px,transparent_1px)] [background-size:10px_10px] bg-white flex items-center justify-center p-2">
                    {form.heroPageImage ? (
                      <img
                        src={form.heroPageImage}
                        alt="Transparent open book page preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-[11px] text-[#736E65] px-3 text-center">
                        Open book spread PNG (center-right)
                      </span>
                    )}
                  </div>
                  <input
                    ref={heroPageInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                    onChange={(e) => void handleUploadHeroLayerFile('page', e)}
                    className="sr-only"
                    aria-label="Upload transparent book page image"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={uploadingHeroSlot === 'page'}
                      onClick={() => heroPageInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg cursor-pointer shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingHeroSlot === 'page' ? 'Uploading...' : 'Upload'}</span>
                    </button>
                    <input
                      type="text"
                      inputMode="url"
                      maxLength={2000}
                      value={form.heroPageImage}
                      onChange={(e) => setForm({ ...form, heroPageImage: e.target.value })}
                      placeholder="Or paste PNG URL..."
                      className="min-w-0 flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                    />
                  </div>
                  <p className="text-[11px] font-mono tabular-nums text-[#6B665D]">
                    Best size: 1400 × 1000 px (7:5 landscape PNG)
                  </p>
                </div>

                {/* Element 3: Standing Book Cover (Transparent PNG) */}
                <div className="p-3.5 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#161615]">
                      3. Book Cover (Transparent PNG)
                    </span>
                    {form.heroCoverImage && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, heroCoverImage: '' })}
                        className="text-[11px] font-medium text-[#736E65] hover:text-[#B83B28] cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="aspect-[16/9] rounded-lg overflow-hidden border border-[#E5E1D8] bg-[radial-gradient(#dcd7cc_1px,transparent_1px)] [background-size:10px_10px] bg-white flex items-center justify-center p-2">
                    {form.heroCoverImage ? (
                      <img
                        src={form.heroCoverImage}
                        alt="Transparent standing book cover preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-[11px] text-[#736E65] px-3 text-center">
                        Standing book cover PNG (right side)
                      </span>
                    )}
                  </div>
                  <input
                    ref={heroCoverInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                    onChange={(e) => void handleUploadHeroLayerFile('cover', e)}
                    className="sr-only"
                    aria-label="Upload transparent hero book cover image"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={uploadingHeroSlot === 'cover'}
                      onClick={() => heroCoverInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg cursor-pointer shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingHeroSlot === 'cover' ? 'Uploading...' : 'Upload'}</span>
                    </button>
                    <input
                      type="text"
                      inputMode="url"
                      maxLength={2000}
                      value={form.heroCoverImage}
                      onChange={(e) => setForm({ ...form, heroCoverImage: e.target.value })}
                      placeholder="Or paste PNG URL..."
                      className="min-w-0 flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                    />
                  </div>
                  <p className="text-[11px] font-mono tabular-nums text-[#6B665D]">
                    Best size: 900 × 1350 px (2:3 portrait PNG)
                  </p>
                </div>
              </div>
            </div>

            {/* Full-Width Live Hero Preview (Always Visible Directly Below Hero Banner Inputs) */}
            {(() => {
              const previewHeroBg = form.heroBackgroundImage.trim() || form.images[0] || '';
              const hasForegroundPngs = Boolean(
                form.heroPageImage.trim() || form.heroCoverImage.trim()
              );
              const resolvedPreviewScrim =
                form.heroScrim === 'default' ? storefrontSettings.heroScrim : form.heroScrim;
              const hasAnyBuyLink = Boolean(
                form.amazonUrl.trim() ||
                  form.secondaryUrl.trim() ||
                  form.buyLinks.some((b) => b.url.trim())
              );

              const previewScrimBottom = hasForegroundPngs
                ? resolvedPreviewScrim === 'light'
                  ? 'linear-gradient(to top, rgba(14,12,10,0.28) 0%, transparent 38%)'
                  : resolvedPreviewScrim === 'deep'
                  ? 'linear-gradient(to top, rgba(10,10,9,0.68) 0%, rgba(10,10,9,0.28) 38%, rgba(10,10,9,0.14) 100%)'
                  : 'linear-gradient(to top, rgba(14,12,10,0.42) 0%, rgba(14,12,10,0.08) 28%, transparent 55%)'
                : resolvedPreviewScrim === 'light'
                ? 'linear-gradient(to top, rgba(15,14,13,0.68) 6%, rgba(15,14,13,0.22) 55%, rgba(15,14,13,0.08) 100%)'
                : resolvedPreviewScrim === 'deep'
                ? 'linear-gradient(to top, rgba(10,10,9,0.92) 15%, rgba(10,10,9,0.62) 60%, rgba(10,10,9,0.34) 100%)'
                : 'linear-gradient(to top, rgba(15,14,13,0.82) 10%, rgba(15,14,13,0.44) 54%, rgba(15,14,13,0.14) 100%)';

              const previewScrimSide = hasForegroundPngs
                ? resolvedPreviewScrim === 'light'
                  ? 'linear-gradient(to right, rgba(14,12,10,0.48) 0%, rgba(14,12,10,0.20) 38%, transparent 65%)'
                  : resolvedPreviewScrim === 'deep'
                  ? 'linear-gradient(to right, rgba(12,11,10,0.86) 0%, rgba(12,11,10,0.50) 44%, transparent 72%)'
                  : 'linear-gradient(to right, rgba(14,12,10,0.72) 0%, rgba(14,12,10,0.36) 40%, transparent 68%)'
                : resolvedPreviewScrim === 'light'
                ? 'linear-gradient(to right, rgba(14,13,12,0.45) 0%, rgba(14,13,12,0.18) 44%, transparent 78%)'
                : resolvedPreviewScrim === 'deep'
                ? 'linear-gradient(to right, rgba(12,11,10,0.86) 0%, rgba(12,11,10,0.48) 54%, transparent 88%)'
                : 'linear-gradient(to right, rgba(14,13,12,0.72) 0%, rgba(14,13,12,0.34) 48%, transparent 82%)';

              return (
                <div className="space-y-2.5 pt-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#5A5751]">
                      Live Hero Banner Preview
                    </h4>
                    <span className="text-[11px] text-[#736E65]">
                      Matches the book&apos;s live page layout ({storefrontSettings.heroStyle === 'modal' ? 'Modal Card Style' : 'Editorial Overlay Style'})
                    </span>
                  </div>

                  <div
                    className={`relative overflow-hidden rounded-xl bg-[#1E2421] text-[#FAF8F4] min-h-[360px] lg:aspect-[16/8] flex flex-col ${
                      storefrontSettings.heroStyle === 'modal' ? 'justify-center' : 'justify-end'
                    } p-6 sm:p-10`}
                  >
                    {previewHeroBg ? (
                      <BookImage
                        src={previewHeroBg}
                        alt={form.title || 'Book hero background preview'}
                        className="w-full h-full object-cover absolute inset-0"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="absolute inset-0"
                        style={{
                          backgroundColor: '#1E2421',
                          backgroundImage:
                            'radial-gradient(circle at 72% 34%, rgba(255,255,255,0.12) 0%, transparent 52%), repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 4px)',
                        }}
                      />
                    )}

                    {/* Top & Contrast Scrims matching BookCoverHero */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/55 via-black/20 to-transparent pointer-events-none"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none"
                      style={{ background: previewScrimBottom }}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none hidden lg:block"
                      style={{ background: previewScrimSide }}
                    />

                    {/* Preview Content */}
                    <div
                      className={`relative z-10 w-full ${
                        hasForegroundPngs
                          ? 'grid grid-cols-1 lg:grid-cols-12 items-end gap-6 lg:gap-5'
                          : ''
                      }`}
                    >
                      <div
                        className={`${
                          hasForegroundPngs ? 'lg:col-span-5 lg:pb-2' : 'max-w-2xl'
                        } space-y-3 ${
                          storefrontSettings.heroStyle === 'modal'
                            ? 'p-5 sm:p-6 rounded-2xl border border-white/20 bg-black/45 backdrop-blur-xl shadow-2xl'
                            : ''
                        }`}
                      >
                        {(form.heroEyebrow.trim() || storefrontSettings.heroShowMeta) && (
                          <div className="space-y-1">
                            {form.heroEyebrow.trim() && (
                              <p className="text-[10px] sm:text-xs uppercase tracking-[0.2em] text-white/85 font-semibold">
                                {form.heroEyebrow.trim()}
                              </p>
                            )}
                            {storefrontSettings.heroShowMeta && (
                              <p className="text-[11px] uppercase tracking-[0.14em] text-[#E5DFD3]/90 font-medium">
                                {form.category || 'Category'} · {form.publicationYearStr || '2026'} · {form.publisher.trim() || 'h1 Publishing'}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="space-y-1.5">
                          <h5 className="font-serif text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold leading-[1.06] tracking-tight text-[#FAF8F4] drop-shadow-[0_2px_14px_rgba(0,0,0,0.45)]">
                            {form.title.trim() || 'Book Title Goes Here'}
                          </h5>
                          <p className="font-serif italic text-base sm:text-lg text-[#EAE4D8]/95">
                            by {form.author.trim() || 'Author Name'}
                          </p>
                          {form.heroTagline.trim() && (
                            <p className="text-sm sm:text-base font-medium text-[#FAF8F4]/95 leading-snug pt-0.5">
                              {form.heroTagline.trim()}
                            </p>
                          )}
                        </div>

                        {storefrontSettings.heroShowDescription && form.heroSubtitle.trim() && (
                          <p className="text-xs sm:text-sm text-[#EAE5DB]/92 leading-relaxed line-clamp-3">
                            <InlineMarkdown
                              text={form.heroSubtitle.trim()}
                              tone="dark"
                              allowLinks={false}
                            />
                          </p>
                        )}

                        <div className="pt-1 flex flex-wrap gap-2">
                          <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F6E9C0] text-[#161615] text-xs font-semibold shadow-md whitespace-nowrap">
                            <span>{settingsForm.heroExploreLabel || 'Explore the Book'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                          {settingsForm.heroShowAuthorBtn && (
                            <span className="inline-flex items-center px-3.5 py-2 rounded-lg border border-white/30 bg-black/35 text-white text-xs font-medium whitespace-nowrap">
                              {settingsForm.heroAuthorBtnLabel || 'Meet the Author'}
                            </span>
                          )}
                          {settingsForm.heroShowMoreBtn && hasAnyBuyLink && (
                            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/30 bg-black/35 text-white text-xs font-medium whitespace-nowrap">
                              <ShoppingBag className="w-3.5 h-3.5" />
                              <span>
                                {!settingsForm.heroMoreBtnLabel.trim() ||
                                settingsForm.heroMoreBtnLabel.trim() === 'More Publications'
                                  ? 'Buy Book'
                                  : settingsForm.heroMoreBtnLabel.trim()}
                              </span>
                            </span>
                          )}
                        </div>
                      </div>

                      {hasForegroundPngs && (
                        <div className="lg:col-span-7 flex items-end justify-center lg:justify-end gap-3 sm:gap-4">
                          {form.heroPageImage.trim() && (
                            <img
                              src={form.heroPageImage.trim()}
                              alt="Book page preview"
                              referrerPolicy="no-referrer"
                              className={`${
                                form.heroCoverImage.trim()
                                  ? 'w-[55%] max-w-[340px] max-h-[240px]'
                                  : 'w-[85%] max-w-[400px] max-h-[260px]'
                              } h-auto object-contain object-bottom`}
                            />
                          )}
                          {form.heroCoverImage.trim() && (
                            <img
                              src={form.heroCoverImage.trim()}
                              alt="Book cover preview"
                              referrerPolicy="no-referrer"
                              className={`${
                                form.heroPageImage.trim()
                                  ? 'w-[41%] max-w-[240px] max-h-[290px]'
                                  : 'w-[70%] max-w-[260px] max-h-[290px]'
                              } h-auto object-contain object-bottom`}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* 2. BOOK DETAILS (Full Synopsis, Web Link, Metadata, Gallery, Buyable Links, Highlights) */}
          <div className="space-y-6 border-t border-[#E5E1D8] pt-6">
            <div className="space-y-0.5">
              <h3 className="font-serif text-xl font-semibold text-[#161615]">
                Book Details
              </h3>
              <p className="text-xs text-[#6B665D]">
                Full edition information, long description, catalogue artwork, purchase links, and specifications shown below the Hero Banner.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Book Web Link / Slug */}
              <div className="space-y-1.5 md:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="prod-slug"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#45423D]"
                  >
                    <Globe className="w-3.5 h-3.5 text-[#736E65]" />
                    <span>Book Web Link (English &amp; non-English URL slug)</span>
                  </label>
                  {extractAsciiBookSlug(form.title) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSlugManuallyEdited(false);
                        setForm((prev) => ({
                          ...prev,
                          slug: extractAsciiBookSlug(prev.title),
                        }));
                      }}
                      className="text-[11px] font-medium text-[#7A3222] hover:underline cursor-pointer"
                    >
                      Auto-fill from title
                    </button>
                  )}
                </div>

                <div className="flex items-stretch rounded-lg border border-[#D8D3C8] bg-[#FAFAF8] overflow-hidden focus-within:ring-2 focus-within:ring-[#161615]">
                  <span className="hidden sm:inline-flex items-center px-3 bg-[#F3F1EC] border-r border-[#E5E1D8] font-mono text-xs text-[#6B665D] select-none">
                    h1publishing.com/books/
                  </span>
                  <input
                    id="prod-slug"
                    type="text"
                    maxLength={160}
                    value={form.slug}
                    onChange={(e) => {
                      setSlugManuallyEdited(true);
                      const cleaned = e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-\s]/g, '')
                        .replace(/\s+/g, '-');
                      setForm({ ...form, slug: cleaned });
                    }}
                    placeholder="e.g. aarachar-malayalam or architecture-of-light"
                    className="flex-1 px-3.5 py-2.5 text-sm font-mono bg-transparent focus:outline-none"
                  />
                </div>

                {form.title.trim() &&
                  !extractAsciiBookSlug(form.title) &&
                  !sanitizeBookSlug(form.slug) && (
                    <p className="text-[11px] text-[#9F3120]">
                      Non-English title detected — enter an English or romanized web link above (e.g. <span className="font-mono">malayalam-edition</span>) so it has its own clean URL instead of falling back to <span className="font-mono">/books/edition</span>.
                    </p>
                  )}

                <p className="text-[11px] text-[#736E65]">
                  Live link:{' '}
                  <span className="font-mono text-[#161615]">
                    /books/
                    {sanitizeBookSlug(form.slug) ||
                      extractAsciiBookSlug(form.title) ||
                      editingId ||
                      'book-domain-slug'}
                  </span>
                </p>
              </div>

              {/* Category */}
              <div className="space-y-2 md:col-span-2">
                <label htmlFor="prod-category" className="block text-xs font-medium text-[#45423D]">
                  Category (type any custom category or click a quick-pick below) *
                </label>
                <input
                  id="prod-category"
                  type="text"
                  required
                  maxLength={80}
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="e.g. Photography Monographs"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {suggestedCategories.map((cat) => {
                    const isCurrent = form.category.trim() === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setForm({ ...form, category: cat })}
                        className={`px-2.5 py-1 text-[11px] rounded-md border transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-[#161615] text-white border-[#161615]'
                            : 'bg-[#F3F1EC] text-[#45423D] border-[#E5E1D8] hover:bg-[#E7E3D8]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="prod-pub-year" className="block text-xs font-medium text-[#45423D]">
                    Publication Year
                  </label>
                  <input
                    id="prod-pub-year"
                    type="number"
                    min="1800"
                    max="2100"
                    value={form.publicationYearStr}
                    onChange={(e) => setForm({ ...form, publicationYearStr: e.target.value })}
                    placeholder="2026"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="prod-publisher" className="block text-xs font-medium text-[#45423D]">
                    Publisher Name
                  </label>
                  <input
                    id="prod-publisher"
                    type="text"
                    maxLength={120}
                    value={form.publisher}
                    onChange={(e) => setForm({ ...form, publisher: e.target.value })}
                    placeholder="h1 Publishing"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="prod-language" className="block text-xs font-medium text-[#45423D]">
                    Language
                  </label>
                  <input
                    id="prod-language"
                    list="h1-language-suggestions"
                    type="text"
                    maxLength={40}
                    value={form.language}
                    onChange={(e) => setForm({ ...form, language: e.target.value })}
                    placeholder="Auto-detect (e.g. English)"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                  <datalist id="h1-language-suggestions">
                    {DEFAULT_LANGUAGES.map((lang) => (
                      <option key={lang} value={lang} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="prod-isbn" className="block text-xs font-medium text-[#45423D]">
                    ISBN
                  </label>
                  <input
                    id="prod-isbn"
                    type="text"
                    value={form.isbn}
                    onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                    placeholder="978-1-..."
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="prod-pages" className="block text-xs font-medium text-[#45423D]">
                    Pages
                  </label>
                  <input
                    id="prod-pages"
                    type="number"
                    min="1"
                    max="10000"
                    value={form.pagesStr}
                    onChange={(e) => setForm({ ...form, pagesStr: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="prod-format" className="block text-xs font-medium text-[#45423D]">
                    Format
                  </label>
                  <input
                    id="prod-format"
                    type="text"
                    value={form.format}
                    onChange={(e) => setForm({ ...form, format: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>
              </div>
            </div>

            {/* Long Description */}
            <div className="space-y-1.5">
              <label htmlFor="prod-desc" className="block text-xs font-medium text-[#45423D]">
                Long Description *{' '}
                <span className="font-normal text-[#736E65]">(Full synopsis in Book Details — supports **bold** &amp; *italic*)</span>
              </label>
              <textarea
                id="prod-desc"
                rows={5}
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Full synopsis, paper weight, binding craftsmanship, and edition notes..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
              />
            </div>

            {/* Catalogue Cover & Interior Gallery */}
            <div className="space-y-3 border-t border-[#ECE8DF] pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-[#45423D]">
                  Catalogue Cover &amp; Interior Gallery ({form.images.length} / 10) — Image #1 appears on shelf cards &amp; fallback backdrops *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {STUDIO_IMAGE_PRESETS.slice(0, 6).map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => addImageToForm(preset.url)}
                      className="px-2.5 py-1 text-[11px] bg-[#F3F1EC] hover:bg-[#E7E3D8] text-[#161615] rounded-md transition-colors cursor-pointer"
                    >
                      + {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  ref={coverFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                  onChange={(e) => void handleUploadCoverFile(e)}
                  className="sr-only"
                  aria-label="Upload book cover image file"
                />
                <button
                  type="button"
                  disabled={uploadingImage || form.images.length >= 10}
                  onClick={() => coverFileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#B83B28] hover:bg-[#9F3120] disabled:opacity-50 text-white rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                </button>

                <input
                  type="text"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  placeholder="Or paste image URL (https://... or /src/assets/images/...)"
                  className="flex-1 px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                />
                <button
                  type="button"
                  onClick={() => addImageToForm(newImageUrl, form.images.length === 0)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#161615] text-white rounded-lg hover:bg-[#2A2A28] whitespace-nowrap cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Add URL</span>
                </button>
              </div>

              {form.images.length === 0 ? (
                <div className="p-4 rounded-lg border border-dashed border-[#D8D3C8] bg-[#FAF8F4] text-xs text-[#6B665D]">
                  No images attached yet. Upload an image file or paste an image URL above — the first image becomes the catalogue cover.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 pt-2">
                  {form.images.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className={`relative group rounded-lg overflow-hidden aspect-[3/4] bg-[#F3F1EC] border ${
                        idx === 0 ? 'border-[#B83B28] ring-2 ring-[#B83B28]/25' : 'border-[#E5E1D8]'
                      }`}
                    >
                      <BookImage
                        src={url}
                        alt={`Product preview ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      {idx === 0 ? (
                        <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded bg-[#B83B28] text-white text-[10px] font-semibold tracking-wide uppercase shadow-xs">
                          Catalogue Cover
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setImageAsCover(idx)}
                          className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded bg-black/75 hover:bg-[#161615] text-white text-[10px] font-medium cursor-pointer"
                        >
                          Set as Cover
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => removeImageFromForm(idx)}
                        aria-label={`Remove image ${idx + 1}`}
                        className="absolute top-1.5 right-1.5 w-7 h-7 rounded-md bg-black/75 text-white flex items-center justify-center hover:bg-[#B83B28] transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>

                      {form.images.length > 1 && (
                        <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveImageInForm(idx, -1)}
                            aria-label={`Move image ${idx + 1} earlier`}
                            className="w-7 h-7 rounded bg-black/70 disabled:opacity-35 text-white flex items-center justify-center hover:bg-black cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-1.5 py-0.5 rounded bg-black/65 text-[10px] font-mono text-white">
                            #{idx + 1}
                          </span>
                          <button
                            type="button"
                            disabled={idx === form.images.length - 1}
                            onClick={() => moveImageInForm(idx, 1)}
                            aria-label={`Move image ${idx + 1} later`}
                            className="w-7 h-7 rounded bg-black/70 disabled:opacity-35 text-white flex items-center justify-center hover:bg-black cursor-pointer"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Buyable Links */}
            <div className="space-y-4 border-t border-[#ECE8DF] pt-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <h4 className="font-serif text-lg font-semibold text-[#161615] flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#B83B28]" />
                    <span>Buyable Links (Retailers &amp; Bookstores)</span>
                  </h4>
                  <p className="text-xs text-[#6B665D]">
                    Only books with direct links added here display Buy buttons on the Hero Banner and Book Details page.
                  </p>
                </div>
                {form.buyLinks.length < 6 && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        buyLinks: [...prev.buyLinks, { label: '', url: '' }],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#FAF8F4] border border-[#D8D3C8] hover:border-[#161615] text-[#161615] rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Buy Link</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="prod-amazon-url" className="block text-xs font-medium text-[#45423D]">
                    {settingsForm.amazonLabel.trim() || 'Amazon'} Link
                  </label>
                  <input
                    id="prod-amazon-url"
                    type="url"
                    maxLength={600}
                    value={form.amazonUrl}
                    onChange={(e) => setForm({ ...form, amazonUrl: e.target.value })}
                    placeholder="https://www.amazon.com/dp/..."
                    className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="prod-secondary-url" className="block text-xs font-medium text-[#45423D]">
                    {settingsForm.secondaryLabel.trim() || 'Bookshop / Secondary Retailer'} Link
                  </label>
                  <input
                    id="prod-secondary-url"
                    type="url"
                    maxLength={600}
                    value={form.secondaryUrl}
                    onChange={(e) => setForm({ ...form, secondaryUrl: e.target.value })}
                    placeholder="https://bookshop.org/books/..."
                    className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>
              </div>

              {form.buyLinks.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#736E65]">
                    Additional Storefront &amp; Edition Links
                  </p>
                  {form.buyLinks.map((link, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-lg border border-[#E5E1D8] bg-[#FAF8F4] flex flex-col sm:flex-row gap-3 items-start"
                    >
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-5 gap-2.5 w-full">
                        <input
                          type="text"
                          maxLength={80}
                          value={link.label}
                          onChange={(e) => {
                            const val = e.target.value;
                            setForm((prev) => ({
                              ...prev,
                              buyLinks: prev.buyLinks.map((row, i) =>
                                i === idx ? { ...row, label: val } : row
                              ),
                            }));
                          }}
                          placeholder="Store Name (e.g. Barnes & Noble, DC Books)"
                          className="sm:col-span-2 w-full px-3 py-2 text-xs font-medium bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
                        />
                        <input
                          type="url"
                          maxLength={600}
                          value={link.url}
                          onChange={(e) => {
                            const val = e.target.value;
                            setForm((prev) => ({
                              ...prev,
                              buyLinks: prev.buyLinks.map((row, i) =>
                                i === idx ? { ...row, url: val } : row
                              ),
                            }));
                          }}
                          placeholder="https://..."
                          className="sm:col-span-3 w-full px-3 py-2 text-xs bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            buyLinks: prev.buyLinks.filter((_, i) => i !== idx),
                          }))
                        }
                        aria-label={`Remove buy link ${idx + 1}`}
                        className="w-8 h-8 rounded-md border border-[#D8D3C8] bg-white text-[#736E65] hover:text-[#B83B28] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Production Highlights Card */}
            <div className="space-y-4 border-t border-[#ECE8DF] pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h4 className="font-serif text-lg font-semibold text-[#161615]">
                    Production Highlights Card
                  </h4>
                  <p className="text-xs text-[#6B665D]">
                    Customize the craft &amp; binding rows shown beside Long Description on this book&apos;s page, or hide the card completely.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2.5 text-xs font-medium text-[#161615] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.showProductionSpecs}
                    onChange={(e) =>
                      setForm({ ...form, showProductionSpecs: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#B83B28]"
                  />
                  <span>
                    {form.showProductionSpecs ? 'Visible on Book Page' : 'Hidden (Removed)'}
                  </span>
                </label>
              </div>

              {form.showProductionSpecs && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-[#5A5751] font-medium">
                      Highlight Rows ({form.productionSpecs.length} / 6)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            productionSpecs: DEFAULT_PRODUCTION_SPECS.map((s) => ({ ...s })),
                          }))
                        }
                        className="px-2.5 py-1 text-[11px] font-medium border border-[#D8D3C8] rounded-md text-[#45423D] hover:bg-[#F3F1EC] cursor-pointer"
                      >
                        Reset to Defaults
                      </button>
                      <button
                        type="button"
                        disabled={form.productionSpecs.length >= 6}
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            productionSpecs: [
                              ...prev.productionSpecs,
                              { title: '', detail: '' },
                            ],
                          }))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#161615] disabled:opacity-40 text-white rounded-md hover:bg-[#2A2A28] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Row</span>
                      </button>
                    </div>
                  </div>

                  {form.productionSpecs.length === 0 ? (
                    <div className="p-4 rounded-lg bg-[#FAF8F4] border border-[#E5E1D8] text-xs text-[#6B665D]">
                      No rows added — the Production Highlights card will be omitted on this book page. Click &ldquo;Add Row&rdquo; or &ldquo;Reset to Defaults&rdquo; to include highlights.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {form.productionSpecs.map((spec, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-lg border border-[#E5E1D8] bg-[#FAF8F4] flex flex-col sm:flex-row gap-3 items-start"
                        >
                          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
                            <input
                              type="text"
                              maxLength={120}
                              value={spec.title}
                              onChange={(e) => {
                                const val = e.target.value;
                                setForm((prev) => ({
                                  ...prev,
                                  productionSpecs: prev.productionSpecs.map((row, i) =>
                                    i === idx ? { ...row, title: val } : row
                                  ),
                                }));
                              }}
                              placeholder="Heading (e.g. Smyth-Sewn Binding)"
                              className="w-full px-3 py-2 text-xs font-medium bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
                            />
                            <input
                              type="text"
                              maxLength={400}
                              value={spec.detail}
                              onChange={(e) => {
                                const val = e.target.value;
                                setForm((prev) => ({
                                  ...prev,
                                  productionSpecs: prev.productionSpecs.map((row, i) =>
                                    i === idx ? { ...row, detail: val } : row
                                  ),
                                }));
                              }}
                              placeholder="Short craft or edition detail..."
                              className="w-full px-3 py-2 text-xs bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                productionSpecs: prev.productionSpecs.filter((_, i) => i !== idx),
                              }))
                            }
                            aria-label={`Remove highlight row ${idx + 1}`}
                            className="w-8 h-8 rounded-md border border-[#D8D3C8] bg-white text-[#736E65] hover:text-[#B83B28] flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {editingId ? (
            <AdminEbookPanel
              key={editingId}
              productId={editingId}
              productTitle={form.title}
              currentUser={currentUser}
            />
          ) : (
            <p className="text-xs text-[#6B665D] border-t border-[#ECE8DF] pt-6">
              Digital edition (flipbook e-book): create the book first, then edit it to upload its PDF.
            </p>
          )}

          {/* Publish Status + Submit */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#ECE8DF] pt-4">
            <label className="inline-flex items-center gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="w-4 h-4 accent-[#B83B28]"
              />
              <span className="text-sm font-medium text-[#161615]">
                Published: {form.isActive ? 'Active (Visible on Website)' : 'Draft (Hidden from Website)'}
              </span>
            </label>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 text-sm font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer"
              >
                {saving ? 'Saving...' : editingId ? 'Update Book' : 'Create Book'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Catalog Inventory (Mobile Cards + Desktop Table) */}
      {activeTab === 'catalog' && (
        <section aria-label="Catalog Inventory" className="bg-white border border-[#E5E1D8] rounded-xl overflow-hidden">
          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-[#ECE8DF]">
            {products.length === 0 && (
              <p className="py-10 px-4 text-center text-sm text-[#6B665D]">
                No books yet. Use Add Product to create your first one.
              </p>
            )}
            {products.map((book) => (
              <div key={book.id} className="p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-14 aspect-[3/4] rounded-md overflow-hidden bg-[#F3F1EC] border border-[#E5E1D8] shrink-0">
                    <BookImage
                      src={book.images[0] || ''}
                      alt={book.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-[11px] text-[#736E65] truncate">{book.category}</p>
                    <p className="font-serif text-base font-semibold text-[#161615] leading-snug line-clamp-2">
                      {book.title}
                    </p>
                    <p className="text-[11px] font-mono text-[#736E65] truncate">
                      /books/{getBookSlug(book)}
                    </p>
                    <div className="flex items-baseline gap-2 font-mono text-xs tabular-nums">
                      <span className="font-semibold text-[#161615]">{book.publicationYear || 2026}</span>
                      <span className="text-[#736E65]">· {book.images.length} plates</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(book)}
                    className={`inline-flex items-center gap-1.5 min-h-[36px] text-xs font-medium cursor-pointer ${
                      book.isActive ? 'text-[#1E6B47]' : 'text-[#736E65]'
                    }`}
                  >
                    {book.isActive ? (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Active</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Inactive</span>
                      </>
                    )}
                  </button>

                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditForm(book)}
                      aria-label={`Edit ${book.title}`}
                      className="px-3 min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border border-[#E5E1D8] text-[#161615] hover:bg-[#F3F1EC] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    {confirmDeleteId === book.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDelete(book.id, book.title)}
                          className="px-2.5 min-h-[36px] text-xs font-medium bg-[#B83B28] text-white rounded-md cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 min-h-[36px] text-xs border border-[#D8D3C8] rounded-md cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(book.id)}
                        aria-label={`Delete ${book.title}`}
                        className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E5E1D8] text-[#736E65] hover:text-[#B83B28] hover:border-[#EBC5BE] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E1D8] bg-[#FAF8F4] text-xs font-semibold text-[#5A5751]">
                  <th className="py-3.5 px-4">Edition</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4 text-right">Year</th>
                  <th className="py-3.5 px-4">Publisher</th>
                  <th className="py-3.5 px-4">Plates</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8DF] text-sm">
                {products.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 px-4 text-center text-[#6B665D]">
                      No books yet. Use Add Product to create your first one.
                    </td>
                  </tr>
                )}
                {products.map((book) => (
                  <tr key={book.id} className="hover:bg-[#FAF8F4] transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 aspect-[3/4] rounded-xs overflow-hidden bg-[#F3F1EC] border border-[#E5E1D8] shrink-0">
                          <BookImage
                            src={book.images[0] || ''}
                            alt={book.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-serif font-semibold text-[#161615] truncate max-w-[260px]">
                            {book.title}
                          </p>
                          <p className="text-xs text-[#736E65] truncate max-w-[260px]">
                            {book.author || 'h1 Publishing'} · <span className="font-mono">/books/{getBookSlug(book)}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#45423D] whitespace-nowrap">
                      {book.category}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#5A5751]">
                      {book.publicationYear || 2026}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#5A5751] whitespace-nowrap">
                      {book.publisher || 'h1 Publishing'}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#5A5751]">
                      {book.images.length}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(book)}
                        className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
                          book.isActive ? 'text-[#1E6B47]' : 'text-[#736E65]'
                        }`}
                      >
                        {book.isActive ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Active</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Inactive</span>
                          </>
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(book)}
                          aria-label={`Edit ${book.title}`}
                          className="p-2 rounded-lg border border-[#E5E1D8] text-[#161615] hover:bg-[#F3F1EC] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        {confirmDeleteId === book.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleDelete(book.id, book.title)}
                              className="px-2.5 py-1.5 text-xs font-medium bg-[#B83B28] text-white rounded-md cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 text-xs border border-[#D8D3C8] rounded-md cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(book.id)}
                            aria-label={`Delete ${book.title}`}
                            className="p-2 rounded-lg border border-[#E5E1D8] text-[#736E65] hover:text-[#B83B28] hover:border-[#EBC5BE] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Home Carousel Picker Tab */}
      {activeTab === 'carousel' && (
        <section aria-label="Home Carousel Selection" className="space-y-6">
          <div className="bg-white border border-[#E5E1D8] rounded-xl p-5 sm:p-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#ECE8DF] pb-4">
              <div className="space-y-1">
                <h2 className="font-serif text-2xl font-semibold text-[#161615]">
                  Home Page Carousel Books
                </h2>
                <p className="text-xs text-[#6B665D] leading-relaxed">
                  Choose which active books appear in the Home page featured carousel and set their order. When none are manually selected, the carousel automatically displays your current active books.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {carouselDraftIds.length > 0 && (
                  <button
                    type="button"
                    disabled={savingAll}
                    onClick={() =>
                      void saveAllStorefront({
                        carouselBookIds: [],
                        successMessage:
                          'Home carousel reset to automatically show current active books.',
                      })
                    }
                    className="px-3.5 py-2 text-xs font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] text-[#161615] cursor-pointer"
                  >
                    Reset to Auto
                  </button>
                )}
              </div>
            </div>

            {/* Selected Order Preview */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5A5751]">
                Selected Order ({carouselDraftIds.length} / 10)
              </p>

              {carouselDraftIds.length === 0 ? (
                <div className="p-4 rounded-lg bg-[#FAF8F4] border border-[#E5E1D8] text-xs text-[#5A5751]">
                  Automatic mode active — the carousel displays all currently active books ({products.filter((b) => b.isActive).length}) from your catalogue. Select specific books below to curate the carousel.
                </div>
              ) : (
                <div className="divide-y divide-[#ECE8DF] border border-[#E5E1D8] rounded-lg bg-[#FAF8F4]">
                  {carouselDraftIds.map((bookId, idx) => {
                    const matched = products.find((b) => b.id === bookId);
                    if (!matched) {
                      return (
                        <div key={bookId} className="p-3 flex items-center justify-between text-xs text-[#736E65]">
                          <span>Missing book ID ({bookId})</span>
                          <button
                            type="button"
                            onClick={() => toggleCarouselBook(bookId)}
                            className="text-[#B83B28] hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div key={bookId} className="p-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono text-xs text-[#736E65] w-5 tabular-nums">
                            {idx + 1}.
                          </span>
                          <div className="w-9 aspect-[3/4] rounded-xs overflow-hidden bg-[#EFECE5] border border-[#E5E1D8] shrink-0">
                            <BookImage
                              src={matched.images[0] || ''}
                              alt={matched.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-serif font-semibold text-sm text-[#161615] truncate">
                              {matched.title}
                            </p>
                            <p className="text-[11px] text-[#736E65] truncate">
                              {matched.author || 'h1 Publishing'} ·{' '}
                              {matched.isActive ? 'Active' : 'Draft (hidden publicly)'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveCarouselBook(idx, -1)}
                            aria-label={`Move ${matched.title} up`}
                            className="w-8 h-8 rounded-md border border-[#E5E1D8] bg-white disabled:opacity-35 flex items-center justify-center hover:bg-[#F3F1EC] cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === carouselDraftIds.length - 1}
                            onClick={() => moveCarouselBook(idx, 1)}
                            aria-label={`Move ${matched.title} down`}
                            className="w-8 h-8 rounded-md border border-[#E5E1D8] bg-white disabled:opacity-35 flex items-center justify-center hover:bg-[#F3F1EC] cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCarouselBook(matched.id)}
                            aria-label={`Remove ${matched.title} from carousel`}
                            className="w-8 h-8 rounded-md border border-[#E5E1D8] bg-white text-[#736E65] hover:text-[#B83B28] flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Catalog Book Checkboxes */}
            <div className="space-y-3 pt-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5A5751]">
                Choose Books from Catalogue
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {products.map((book) => {
                  const selected = carouselDraftIds.includes(book.id);
                  return (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => toggleCarouselBook(book.id)}
                      className={`p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#161615] bg-[#FAF8F4]'
                          : 'border-[#E5E1D8] bg-white hover:border-[#C5BFB3]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 aspect-[3/4] rounded-xs overflow-hidden bg-[#EFECE5] border border-[#E5E1D8] shrink-0">
                          <BookImage
                            src={book.images[0] || ''}
                            alt={book.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-serif text-sm font-semibold text-[#161615] truncate">
                            {book.title}
                          </p>
                          <p className="text-[11px] text-[#736E65] truncate">
                            {book.author || 'h1 Publishing'} · {book.isActive ? 'Active' : 'Draft'}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-[#161615] border-[#161615] text-white'
                            : 'border-[#C9C3B8] bg-white'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Homepage Category Display Order */}
          <div className="bg-white border border-[#E5E1D8] rounded-xl p-5 sm:p-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#ECE8DF] pb-4">
              <div className="space-y-1">
                <h2 className="font-serif text-2xl font-semibold text-[#161615]">
                  Homepage Category Order
                </h2>
                <p className="text-xs text-[#6B665D] leading-relaxed">
                  Arrange the order in which active book categories appear down the Home page, then click Save Category Order to publish immediately without touching other settings tabs.
                </p>
                {hasUnsavedCategoryOrder && (
                  <p className="text-[11px] font-medium text-amber-800 pt-0.5">
                    Unsaved category order changes — click Save Category Order to publish.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={savingOrder || savingAll}
                  onClick={() => void saveCategoryOrderOnly()}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-60 ${
                    hasUnsavedCategoryOrder
                      ? 'bg-[#B83B28] hover:bg-[#9E3120] text-white'
                      : 'bg-[#161615] hover:bg-[#2F2D2A] text-white'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{savingOrder ? 'Saving Order...' : 'Save Category Order'}</span>
                </button>
                {settingsForm.homeCategoryOrder.length > 0 && (
                  <button
                    type="button"
                    disabled={savingOrder || savingAll}
                    onClick={() =>
                      void saveCategoryOrderOnly(
                        [],
                        'Homepage book category order reset to default.'
                      )
                    }
                    className="px-3.5 py-2 text-xs font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] text-[#161615] cursor-pointer disabled:opacity-60"
                  >
                    Reset Default
                  </button>
                )}
              </div>
            </div>

            {orderedHomeCategories.length === 0 ? (
              <div className="p-4 rounded-lg bg-[#FAF8F4] border border-[#E5E1D8] text-xs text-[#5A5751]">
                No book categories found yet. Add books to your catalogue to arrange category shelves.
              </div>
            ) : (
              <div className="divide-y divide-[#ECE8DF] border border-[#E5E1D8] rounded-lg bg-[#FAF8F4]">
                {orderedHomeCategories.map((cat, idx) => (
                  <div key={cat.label} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs text-[#736E65] w-5 tabular-nums">
                        {idx + 1}.
                      </span>
                      <div className="min-w-0">
                        <p className="font-serif font-semibold text-sm sm:text-base text-[#161615] truncate">
                          {cat.label}
                        </p>
                        <p className="text-[11px] text-[#736E65]">
                          {cat.active} active {cat.active === 1 ? 'book' : 'books'}
                          {cat.total > cat.active
                            ? ` · ${cat.total - cat.active} draft`
                            : ''}
                          {cat.active === 0 ? ' (hidden until active)' : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveHomeCategory(idx, -1)}
                        aria-label={`Move ${cat.label} up`}
                        className="w-8 h-8 rounded-md border border-[#E5E1D8] bg-white disabled:opacity-35 flex items-center justify-center hover:bg-[#F3F1EC] cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === orderedHomeCategories.length - 1}
                        onClick={() => moveHomeCategory(idx, 1)}
                        aria-label={`Move ${cat.label} down`}
                        className="w-8 h-8 rounded-md border border-[#E5E1D8] bg-white disabled:opacity-35 flex items-center justify-center hover:bg-[#F3F1EC] cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Customizable Homepage Newsletter Spotlight */}
          <div className="bg-white border border-[#E5E1D8] rounded-xl p-5 sm:p-7 space-y-5">
            <div className="border-b border-[#ECE8DF] pb-4 space-y-1">
              <h2 className="font-serif text-2xl font-semibold text-[#161615]">
                Homepage Newsletter / News Segment
              </h2>
              <p className="text-xs text-[#6B665D] leading-relaxed">
                Display a customizable editorial dispatch banner on the Home page that links readers directly to a chosen release announcement on <span className="font-mono text-[#161615]">/news</span>.
              </p>
            </div>

            <label className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] cursor-pointer">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[#161615]">
                  Show Newsletter Segment on Homepage
                </p>
                <p className="text-xs text-[#6B665D]">
                  Toggle visibility of the editorial dispatch banner on the storefront landing page.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settingsForm.homeNewsletterEnabled}
                onChange={(e) =>
                  setSettingsForm((prev) => ({
                    ...prev,
                    homeNewsletterEnabled: e.target.checked,
                  }))
                }
                className="w-4 h-4 accent-[#161615]"
              />
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#45423D]">
                  Linked News Dispatch
                </label>
                <select
                  value={settingsForm.homeNewsletterNewsId}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      homeNewsletterNewsId: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#161615]"
                >
                  <option value="">Latest Published News Release (Auto)</option>
                  {newsPosts.map((post) => (
                    <option key={post.id} value={post.id}>
                      {post.title} ({post.publishedDate})
                      {!post.isPublished ? ' — Draft' : ''}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#736E65]">
                  Clicking the CTA opens <span className="font-mono">/news</span> scrolled directly to this release.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#45423D]">
                  Homepage Placement
                </label>
                <select
                  value={settingsForm.homeNewsletterPosition}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      homeNewsletterPosition:
                        e.target.value === 'bottom' ? 'bottom' : 'top',
                    }))
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#161615]"
                >
                  <option value="top">Top — Directly below Hero Carousel</option>
                  <option value="bottom">Bottom — Below Category Shelves</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#45423D]">
                  Eyebrow Label
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={settingsForm.homeNewsletterEyebrow}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      homeNewsletterEyebrow: e.target.value,
                    }))
                  }
                  placeholder="Press Dispatch"
                  className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#161615]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#45423D]">
                  CTA Button Label
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={settingsForm.homeNewsletterCtaLabel}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      homeNewsletterCtaLabel: e.target.value,
                    }))
                  }
                  placeholder="Read Dispatch"
                  className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#161615]"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label className="text-xs font-medium text-[#45423D]">
                  Custom Headline Override{' '}
                  <span className="text-[#8A8479] font-normal">(optional — defaults to the selected news title)</span>
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={settingsForm.homeNewsletterTitle}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      homeNewsletterTitle: e.target.value,
                    }))
                  }
                  placeholder="Leave blank to inherit the linked news headline"
                  className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#161615]"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label className="text-xs font-medium text-[#45423D]">
                  Custom Short Description Override{' '}
                  <span className="text-[#8A8479] font-normal">(optional — defaults to the selected news summary)</span>
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={settingsForm.homeNewsletterDescription}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      homeNewsletterDescription: e.target.value,
                    }))
                  }
                  placeholder="Leave blank to inherit the linked news summary"
                  className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#DDD8CE] rounded-lg focus:outline-none focus:border-[#161615]"
                />
              </div>
            </div>

            {/* Live Segment Preview */}
            {(() => {
              const publishedPosts = newsPosts.filter((p) => p.isPublished);
              const matched = settingsForm.homeNewsletterNewsId
                ? newsPosts.find((p) => p.id === settingsForm.homeNewsletterNewsId) ??
                  publishedPosts[0] ??
                  null
                : publishedPosts[0] ?? newsPosts[0] ?? null;
              const previewEyebrow =
                settingsForm.homeNewsletterEyebrow.trim() || 'Press Dispatch';
              const previewTitle =
                settingsForm.homeNewsletterTitle.trim() ||
                matched?.title ||
                'Select or publish a news dispatch';
              const previewDesc =
                settingsForm.homeNewsletterDescription.trim() ||
                matched?.summary ||
                '';
              const previewCta =
                settingsForm.homeNewsletterCtaLabel.trim() || 'Read Dispatch';

              return (
                <div className="space-y-2 pt-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#5A5751]">
                    Homepage Preview {!settingsForm.homeNewsletterEnabled ? '(Currently Hidden)' : ''}
                  </p>
                  <div
                    className={`bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      !settingsForm.homeNewsletterEnabled ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#7A3222]">
                        <Newspaper className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                        <span>{previewEyebrow}</span>
                        {matched?.publishedDate && (
                          <>
                            <span className="text-[#8A8479]">·</span>
                            <span className="text-[#6B665D] tabular-nums">
                              {matched.publishedDate}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="font-serif text-base sm:text-lg font-semibold text-[#161615] truncate">
                        {previewTitle}
                      </p>
                      {previewDesc && (
                        <p className="text-xs text-[#5A5751] line-clamp-2">
                          {previewDesc}
                        </p>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#161615] text-white rounded-lg whitespace-nowrap shrink-0 self-start md:self-center">
                      <span>{previewCta}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>
      )}

      {/* Site Footer Content Customization Tab */}
      {activeTab === 'footer' && (
        <section aria-label="Site Footer Content Customization" className="space-y-6">
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-8"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#ECE8DF] pb-5">
              <div className="space-y-1">
                <h2 className="font-serif text-2xl font-semibold text-[#161615]">
                  Site Footer Content
                </h2>
                <p className="text-xs text-[#6B665D] leading-relaxed">
                  Modify every line, link, editorial column, and copyright notice displayed in the site-wide footer. Changes appear immediately in the live preview below.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingAll}
                className="px-5 py-2.5 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
              >
                {savingAll ? 'Saving All...' : 'Save All Changes'}
              </button>
            </div>

            {/* Live Footer Preview */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5A5751]">
                Live Footer Preview
              </p>
              <div className="border border-[#E5E1D8] rounded-xl overflow-hidden bg-[#F3F1EC] px-4 sm:px-7 py-6 space-y-5">
                {(() => {
                  const previewTitle = settingsForm.footerBrandTitle.trim();
                  const previewTagline = settingsForm.footerTagline.trim();
                  const showNav =
                    settingsForm.footerShowNav && settingsForm.footerNavLinks.length > 0;
                  const showCols =
                    settingsForm.footerShowColumns && settingsForm.footerColumns.length > 0;
                  const colCount = settingsForm.footerColumns.length;
                  const colsGridClass =
                    colCount === 1
                      ? 'grid-cols-1'
                      : colCount === 2
                      ? 'grid-cols-1 md:grid-cols-2'
                      : colCount >= 4
                      ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
                      : 'grid-cols-1 md:grid-cols-3';
                  const previewCopyright = settingsForm.footerCopyright
                    .replace(/\{year\}/gi, String(new Date().getFullYear()))
                    .trim();
                  const showBottom = settingsForm.footerShowSocial || Boolean(previewCopyright);

                  if (!previewTitle && !previewTagline && !showNav && !showCols && !showBottom) {
                    return (
                      <p className="text-xs text-[#736E65] text-center py-4">
                        All footer blocks are currently empty or hidden.
                      </p>
                    );
                  }

                  return (
                    <>
                      {(previewTitle || previewTagline || showNav) && (
                        <div
                          className={`flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                            showCols || showBottom ? 'pb-5 border-b border-[#E5E1D8]' : ''
                          }`}
                        >
                          {(previewTitle || previewTagline) && (
                            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                              {previewTitle && (
                                <span className="font-serif text-lg font-semibold text-[#161615]">
                                  {previewTitle}
                                </span>
                              )}
                              {previewTagline && (
                                <span className="text-xs text-[#6B665D]">{previewTagline}</span>
                              )}
                            </div>
                          )}

                          {showNav && (
                            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#45423D]">
                              {settingsForm.footerNavLinks.map((link, idx) => (
                                <span key={`prev-nav-${idx}`}>
                                  {link.label.trim() || 'Untitled'}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {showCols && (
                        <div
                          className={`grid ${colsGridClass} gap-4 ${
                            showBottom ? 'py-4 border-b border-[#E5E1D8]' : ''
                          } text-xs leading-relaxed text-[#5A5751]`}
                        >
                          {settingsForm.footerColumns.map((col, idx) => (
                            <div key={`prev-col-${idx}`} className="space-y-1">
                              {col.heading.trim() && (
                                <p className="font-semibold uppercase tracking-[0.12em] text-[#736E65] text-[10px]">
                                  {col.heading.trim()}
                                </p>
                              )}
                              {col.body.trim() && <p>{col.body.trim()}</p>}
                            </div>
                          ))}
                        </div>
                      )}

                      {showBottom && (
                        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                          {settingsForm.footerShowSocial ? (
                            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#5A5751] pointer-events-none">
                              <SocialLinksRow
                                settings={{
                                  ...settingsForm,
                                  updatedAt: storefrontSettings.updatedAt,
                                }}
                              />
                              {settingsForm.contactEmail.trim() && (
                                <span className="inline-flex items-center gap-1.5">
                                  <Mail className="w-4 h-4" strokeWidth={1.75} />
                                  <span>{settingsForm.contactEmail.trim()}</span>
                                </span>
                              )}
                            </div>
                          ) : (
                            <div />
                          )}
                          {previewCopyright && (
                            <span className="text-xs text-[#8A8479]">{previewCopyright}</span>
                          )}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Section 1: Middle Editorial Columns (Selected Footer Element) */}
            <div className="pt-2 border-t border-[#ECE8DF] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="font-serif text-xl font-semibold text-[#161615]">
                    Editorial Columns
                  </h3>
                  <p className="text-xs text-[#6B665D]">
                    Edit the multi-column editorial blocks in the middle of the footer (up to 4 columns).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#161615] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={settingsForm.footerShowColumns}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          footerShowColumns: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-[#B83B28]"
                    />
                    <span>Show Columns</span>
                  </label>

                  <button
                    type="button"
                    onClick={() =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        footerShowColumns: true,
                        footerColumns: DEFAULT_FOOTER_COLUMNS.map((c) => ({ ...c })),
                      }))
                    }
                    className="px-3 py-1.5 text-xs font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] text-[#45423D] whitespace-nowrap cursor-pointer"
                  >
                    Reset Defaults
                  </button>

                  {settingsForm.footerColumns.length < 4 && (
                    <button
                      type="button"
                      onClick={addFooterColumn}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Column</span>
                    </button>
                  )}
                </div>
              </div>

              {settingsForm.footerColumns.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-[#D8D3C8] bg-[#FAF8F4] text-center space-y-2">
                  <p className="text-xs text-[#6B665D]">
                    No editorial columns configured. Add a column or reset to defaults.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {settingsForm.footerColumns.map((col, idx) => (
                    <div
                      key={`edit-footer-col-${idx}`}
                      className={`p-4 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] space-y-3 ${
                        !settingsForm.footerShowColumns ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#161615]">
                          Column {idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveFooterColumn(idx, -1)}
                            aria-label={`Move column ${idx + 1} left`}
                            className="w-7 h-7 inline-flex items-center justify-center rounded border border-[#E5E1D8] bg-white text-[#5A5751] hover:text-[#161615] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === settingsForm.footerColumns.length - 1}
                            onClick={() => moveFooterColumn(idx, 1)}
                            aria-label={`Move column ${idx + 1} right`}
                            className="w-7 h-7 inline-flex items-center justify-center rounded border border-[#E5E1D8] bg-white text-[#5A5751] hover:text-[#161615] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFooterColumn(idx)}
                            aria-label={`Remove column ${idx + 1}`}
                            className="w-7 h-7 inline-flex items-center justify-center rounded border border-[#E5E1D8] bg-white text-[#736E65] hover:text-[#B83B28] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor={`footer-col-heading-${idx}`}
                          className="block text-xs font-medium text-[#45423D]"
                        >
                          Heading
                        </label>
                        <input
                          id={`footer-col-heading-${idx}`}
                          type="text"
                          maxLength={80}
                          value={col.heading}
                          onChange={(e) => updateFooterColumn(idx, 'heading', e.target.value)}
                          placeholder="e.g. Bookmaking & Paper"
                          className="w-full px-3 py-2 text-xs bg-white border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor={`footer-col-body-${idx}`}
                          className="block text-xs font-medium text-[#45423D]"
                        >
                          Body Text
                        </label>
                        <textarea
                          id={`footer-col-body-${idx}`}
                          rows={3}
                          maxLength={400}
                          value={col.body}
                          onChange={(e) => updateFooterColumn(idx, 'body', e.target.value)}
                          placeholder="Write editorial note, address, or imprint details..."
                          className="w-full px-3 py-2 text-xs leading-relaxed bg-white border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Section 2: Top Brand Lockup & Footer Navigation Links */}
            <div className="pt-6 border-t border-[#ECE8DF] space-y-5">
              <div className="space-y-1">
                <h3 className="font-serif text-xl font-semibold text-[#161615]">
                  Brand Header &amp; Navigation Links
                </h3>
                <p className="text-xs text-[#6B665D]">
                  Customize the imprint title, short descriptor, and navigation links shown along the top row of the footer.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="footer-brand-title" className="block text-xs font-medium text-[#45423D]">
                    Footer Brand Title
                  </label>
                  <input
                    id="footer-brand-title"
                    type="text"
                    maxLength={80}
                    value={settingsForm.footerBrandTitle}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        footerBrandTitle: e.target.value,
                      }))
                    }
                    placeholder="h1 Publishing"
                    className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="footer-tagline" className="block text-xs font-medium text-[#45423D]">
                    Footer Tagline
                  </label>
                  <input
                    id="footer-tagline"
                    type="text"
                    maxLength={200}
                    value={settingsForm.footerTagline}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        footerTagline: e.target.value,
                      }))
                    }
                    placeholder="Independent literary & monograph publishing house"
                    className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#161615] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={settingsForm.footerShowNav}
                      onChange={(e) =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          footerShowNav: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-[#B83B28]"
                    />
                    <span>Show Footer Navigation Links</span>
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSettingsForm((prev) => ({
                          ...prev,
                          footerShowNav: true,
                          footerNavLinks: DEFAULT_FOOTER_NAV_LINKS.map((l) => ({ ...l })),
                        }))
                      }
                      className="px-3 py-1.5 text-xs font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] text-[#45423D] whitespace-nowrap cursor-pointer"
                    >
                      Reset Defaults
                    </button>
                    {settingsForm.footerNavLinks.length < 10 && (
                      <button
                        type="button"
                        onClick={addFooterNavLink}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Link</span>
                      </button>
                    )}
                  </div>
                </div>

                {settingsForm.footerNavLinks.length === 0 ? (
                  <p className="text-xs text-[#736E65] p-4 rounded-lg border border-dashed border-[#D8D3C8] bg-[#FAF8F4]">
                    No navigation links added.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {settingsForm.footerNavLinks.map((link, idx) => {
                      const internalTargets = new Set([
                        'home',
                        'books',
                        'authors',
                        'news',
                        'about',
                        'contact',
                        'terms',
                      ]);
                      const isInternal = internalTargets.has(link.target.toLowerCase());

                      return (
                        <div
                          key={`footer-nav-edit-${idx}`}
                          className={`grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center p-3 rounded-lg border border-[#E5E1D8] bg-[#FAF8F4] ${
                            !settingsForm.footerShowNav ? 'opacity-60' : ''
                          }`}
                        >
                          <div className="md:col-span-4">
                            <input
                              type="text"
                              maxLength={60}
                              aria-label={`Footer link ${idx + 1} label`}
                              value={link.label}
                              onChange={(e) =>
                                updateFooterNavLink(idx, 'label', e.target.value)
                              }
                              placeholder="Link Label (e.g. Books)"
                              className="w-full px-3 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
                            />
                          </div>

                          <div className="md:col-span-3">
                            <select
                              aria-label={`Footer link ${idx + 1} destination type`}
                              value={isInternal ? link.target.toLowerCase() : '__custom__'}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val === '__custom__') {
                                  updateFooterNavLink(
                                    idx,
                                    'target',
                                    isInternal ? 'https://' : link.target
                                  );
                                } else {
                                  updateFooterNavLink(idx, 'target', val);
                                }
                              }}
                              className="w-full px-3 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
                            >
                              <option value="home">Page: Home</option>
                              <option value="books">Page: Books</option>
                              <option value="authors">Page: Authors</option>
                              <option value="news">Page: News</option>
                              <option value="about">Page: About Us</option>
                              <option value="contact">Page: Contact</option>
                              <option value="terms">Page: Terms &amp; Conditions</option>
                              <option value="__custom__">Custom URL / Path</option>
                            </select>
                          </div>

                          <div className="md:col-span-3">
                            {!isInternal ? (
                              <input
                                type="text"
                                maxLength={300}
                                aria-label={`Footer link ${idx + 1} custom URL`}
                                value={link.target}
                                onChange={(e) =>
                                  updateFooterNavLink(idx, 'target', e.target.value)
                                }
                                placeholder="https://example.com or /path"
                                className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
                              />
                            ) : (
                              <span className="block px-2 text-[11px] font-mono text-[#736E65] truncate">
                                /{link.target.toLowerCase() === 'home' ? '' : link.target.toLowerCase()}
                              </span>
                            )}
                          </div>

                          <div className="md:col-span-2 flex items-center justify-end gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveFooterNavLink(idx, -1)}
                              aria-label={`Move link ${idx + 1} up`}
                              className="w-7 h-7 inline-flex items-center justify-center rounded border border-[#E5E1D8] bg-white text-[#5A5751] hover:text-[#161615] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === settingsForm.footerNavLinks.length - 1}
                              onClick={() => moveFooterNavLink(idx, 1)}
                              aria-label={`Move link ${idx + 1} down`}
                              className="w-7 h-7 inline-flex items-center justify-center rounded border border-[#E5E1D8] bg-white text-[#5A5751] hover:text-[#161615] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeFooterNavLink(idx)}
                              aria-label={`Remove link ${idx + 1}`}
                              className="w-7 h-7 inline-flex items-center justify-center rounded border border-[#E5E1D8] bg-white text-[#736E65] hover:text-[#B83B28] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Section 3: Bottom Row (Copyright, Contact Email & Social Channels) */}
            <div className="pt-6 border-t border-[#ECE8DF] space-y-4">
              <div className="space-y-1">
                <h3 className="font-serif text-xl font-semibold text-[#161615]">
                  Bottom Bar: Copyright, Email &amp; Social Links
                </h3>
                <p className="text-xs text-[#6B665D]">
                  Customize the copyright line and choose whether social channels and the editorial email appear at the bottom of the footer.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="footer-copyright" className="block text-xs font-medium text-[#45423D]">
                    Copyright Text
                  </label>
                  <input
                    id="footer-copyright"
                    type="text"
                    maxLength={160}
                    value={settingsForm.footerCopyright}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        footerCopyright: e.target.value,
                      }))
                    }
                    placeholder="© {year} h1 Publishing. All rights reserved."
                    className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                  <p className="text-[11px] text-[#736E65]">
                    Use <span className="font-mono">{'{year}'}</span> to automatically insert the current year. Leave blank to hide.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="footer-contact-email" className="block text-xs font-medium text-[#45423D]">
                    Footer &amp; Contact Email
                  </label>
                  <input
                    id="footer-contact-email"
                    type="email"
                    maxLength={160}
                    value={settingsForm.contactEmail}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        contactEmail: e.target.value,
                      }))
                    }
                    placeholder="press@h1publishing.com"
                    className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                  <p className="text-[11px] text-[#736E65]">
                    Shared with About Us and Contact pages. Leave blank to hide email in footer.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#161615] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={settingsForm.footerShowSocial}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        footerShowSocial: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-[#B83B28]"
                  />
                  <span>Show Social Media Links &amp; Email in Footer</span>
                </label>

                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className="text-xs font-medium text-[#7A3222] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Edit Social Media URLs in Settings →
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-[#ECE8DF]">
              <button
                type="submit"
                disabled={savingAll}
                className="px-5 py-2.5 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer"
              >
                {savingAll ? 'Saving All...' : 'Save All Changes'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* News Releases Markdown Editor Tab */}
      {activeTab === 'news' && (
        <section aria-label="News Releases Markdown Editor" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E5E1D8] rounded-xl p-5">
            <div className="space-y-1">
              <h2 className="font-serif text-xl font-semibold text-[#161615]">
                New Book Release News (Markdown)
              </h2>
              <p className="text-xs text-[#6B665D]">
                Create and customize release dispatches shown on the public{' '}
                <span className="font-mono text-[#161615]">/news</span> page using full Markdown formatting.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {canSeedNews && (
                <button
                  type="button"
                  disabled={seedingNews}
                  onClick={handleSeedNews}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#F3F1EC] border border-[#D8D3C8] text-[#161615] rounded-lg hover:bg-[#E7E3D8] transition-colors cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>{seedingNews ? 'Seeding...' : 'Seed Starter News'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={openCreateNewsForm}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium bg-[#B83B28] hover:bg-[#9F3120] text-white rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>New Release Post</span>
              </button>
            </div>
          </div>

          {newsFormOpen && (
            <form
              onSubmit={handleSaveNews}
              className="bg-white border border-[#E5E1D8] rounded-xl p-5 sm:p-8 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[#ECE8DF] pb-4">
                <h3 className="font-serif text-2xl font-semibold text-[#161615]">
                  {newsEditingId ? 'Edit Release Post' : 'New Release Dispatch'}
                </h3>
                <button
                  type="button"
                  onClick={() => setNewsFormOpen(false)}
                  aria-label="Close news editor"
                  className="w-9 h-9 rounded-lg border border-[#E5E1D8] flex items-center justify-center text-[#5A5751] hover:text-[#161615] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 space-y-1.5">
                  <label htmlFor="news-title" className="block text-xs font-medium text-[#45423D]">
                    Headline *
                  </label>
                  <input
                    id="news-title"
                    type="text"
                    required
                    maxLength={160}
                    value={newsForm.title}
                    onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })}
                    placeholder="e.g. Winter Printing: Three Architectural Volumes"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="news-date" className="block text-xs font-medium text-[#45423D]">
                    Publication Date *
                  </label>
                  <input
                    id="news-date"
                    type="date"
                    required
                    value={newsForm.publishedDate}
                    onChange={(e) => setNewsForm({ ...newsForm, publishedDate: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="news-summary" className="block text-xs font-medium text-[#45423D]">
                    Short Summary (optional)
                  </label>
                  <input
                    id="news-summary"
                    type="text"
                    maxLength={400}
                    value={newsForm.summary}
                    onChange={(e) => setNewsForm({ ...newsForm, summary: e.target.value })}
                    placeholder="One-line summary shown under the headline"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="news-cover" className="block text-xs font-medium text-[#45423D]">
                    Cover Image (Upload or URL, optional)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="news-cover"
                      type="text"
                      maxLength={2000}
                      value={newsForm.coverImage}
                      onChange={(e) => setNewsForm({ ...newsForm, coverImage: e.target.value })}
                      placeholder="https://... or /media/..."
                      className="flex-1 px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                    />
                    <input
                      ref={newsCoverInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                      onChange={handleUploadNewsCoverFile}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      disabled={uploadingNewsImage}
                      onClick={() => newsCoverInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium bg-[#161615] hover:bg-[#7A3222] text-white rounded-lg disabled:opacity-50 shrink-0 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingNewsImage ? 'Uploading...' : 'Upload Image'}</span>
                    </button>
                  </div>
                  {newsForm.coverImage && (
                    <div className="pt-1 flex items-center gap-3">
                      <BookImage
                        src={newsForm.coverImage}
                        alt="News cover preview"
                        className="w-20 h-14 object-cover rounded-md border border-[#E5E1D8] bg-[#F3F1EC]"
                      />
                      <button
                        type="button"
                        onClick={() => setNewsForm({ ...newsForm, coverImage: '' })}
                        className="text-[11px] text-[#B83B28] hover:underline cursor-pointer"
                      >
                        Remove image
                      </button>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {STUDIO_IMAGE_PRESETS.slice(0, 3).map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setNewsForm({ ...newsForm, coverImage: preset.url })}
                        className="px-2 py-0.5 text-[11px] bg-[#F3F1EC] hover:bg-[#E7E3D8] text-[#45423D] rounded cursor-pointer"
                      >
                        Use {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Markdown Editor Toolbar + Split / Preview Switcher */}
              <div className="space-y-2.5 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => insertMarkdownSnippet('## ', '', 'Heading')}
                      className="px-2.5 py-1 text-xs font-mono bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                    >
                      H2
                    </button>
                    <button
                      type="button"
                      onClick={() => insertMarkdownSnippet('### ', '', 'Subheading')}
                      className="px-2.5 py-1 text-xs font-mono bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                    >
                      H3
                    </button>
                    <button
                      type="button"
                      onClick={() => insertMarkdownSnippet('**', '**', 'bold text')}
                      className="px-2.5 py-1 text-xs font-semibold bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                    >
                      B
                    </button>
                    <button
                      type="button"
                      onClick={() => insertMarkdownSnippet('*', '*', 'italic text')}
                      className="px-2.5 py-1 text-xs italic bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                    >
                      I
                    </button>
                    <button
                      type="button"
                      onClick={() => insertMarkdownSnippet('\n- ', '', 'List item')}
                      className="px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                    >
                      List
                    </button>
                    <button
                      type="button"
                      onClick={() => insertMarkdownSnippet('\n> ', '', 'Pull quote')}
                      className="px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                    >
                      Quote
                    </button>
                    <button
                      type="button"
                      onClick={() => insertMarkdownSnippet('[', '](/books)', 'Book Title')}
                      className="px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                    >
                      Link
                    </button>
                    <button
                      type="button"
                      onClick={() => insertMarkdownSnippet('\n---\n', '', '')}
                      className="px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                    >
                      Divider
                    </button>
                  </div>

                  <div className="inline-flex p-0.5 bg-[#EFECE5] rounded-lg text-xs">
                    {(['split', 'write', 'preview'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setNewsEditorMode(mode)}
                        className={`px-2.5 py-1 rounded-md capitalize cursor-pointer ${
                          newsEditorMode === mode
                            ? 'bg-white text-[#161615] font-medium shadow-xs'
                            : 'text-[#5A5751]'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  className={`grid gap-4 ${
                    newsEditorMode === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {newsEditorMode !== 'preview' && (
                    <textarea
                      ref={markdownTextareaRef}
                      rows={14}
                      required
                      maxLength={15000}
                      value={newsForm.markdownContent}
                      onChange={(e) =>
                        setNewsForm({ ...newsForm, markdownContent: e.target.value })
                      }
                      aria-label="Markdown release content"
                      placeholder="Write release announcement in Markdown..."
                      className="w-full p-4 text-sm font-mono leading-relaxed bg-[#FAFAF8] border border-[#D8D3C8] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#161615]"
                    />
                  )}

                  {newsEditorMode !== 'write' && (
                    <div className="p-5 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] max-h-[420px] overflow-y-auto">
                      <p className="text-[11px] font-mono uppercase tracking-wider text-[#736E65] mb-3 pb-2 border-b border-[#E5E1D8]">
                        Live Markdown Preview
                      </p>
                      <MarkdownRenderer content={newsForm.markdownContent} />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#ECE8DF] pt-4">
                <label className="inline-flex items-center gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={newsForm.isPublished}
                    onChange={(e) =>
                      setNewsForm({ ...newsForm, isPublished: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#B83B28]"
                  />
                  <span className="text-sm font-medium text-[#161615]">
                    {newsForm.isPublished
                      ? 'Published (Visible on /news)'
                      : 'Draft (Hidden from /news)'}
                  </span>
                </label>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setNewsFormOpen(false)}
                    className="px-4 py-2 text-sm font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingNews}
                    className="px-5 py-2 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer"
                  >
                    {savingNews
                      ? 'Saving...'
                      : newsEditingId
                      ? 'Update Release Post'
                      : 'Publish Release Post'}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E5E1D8] rounded-xl divide-y divide-[#ECE8DF]">
            {newsPosts.length === 0 && (
              <p className="p-8 text-center text-sm text-[#6B665D]">
                No news posts yet. Use New Release Post to write your first one.
              </p>
            )}
            {newsPosts.map((post) => (
              <div
                key={post.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-[#736E65]">
                    <span className="font-mono tabular-nums">{post.publishedDate}</span>
                    <span aria-hidden="true">·</span>
                    <span className={post.isPublished ? 'text-[#1E6B47] font-medium' : 'text-[#736E65]'}>
                      {post.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <h3 className="font-serif text-lg font-semibold text-[#161615] truncate">
                    {post.title}
                  </h3>
                  {post.summary && (
                    <p className="text-xs text-[#5A5751] line-clamp-1">{post.summary}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggleNewsPublished(post)}
                    className="px-3 min-h-[36px] text-xs font-medium rounded-lg border border-[#E5E1D8] text-[#161615] hover:bg-[#F3F1EC] cursor-pointer"
                  >
                    {post.isPublished ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditNewsForm(post)}
                    className="px-3 min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border border-[#E5E1D8] text-[#161615] hover:bg-[#F3F1EC] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit MD</span>
                  </button>
                  {confirmDeleteNewsId === post.id ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleDeleteNews(post.id, post.title)}
                        className="px-2.5 min-h-[36px] text-xs font-medium bg-[#B83B28] text-white rounded-md cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteNewsId(null)}
                        className="px-2 min-h-[36px] text-xs border border-[#D8D3C8] rounded-md cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteNewsId(post.id)}
                      aria-label={`Delete ${post.title}`}
                      className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E5E1D8] text-[#736E65] hover:text-[#B83B28] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Users & Admin Role Assignment Tab */}
      {activeTab === 'users' && (
        <section aria-label="User Accounts and Admin Assignment" className="space-y-6">
          <div className="bg-white border border-[#E5E1D8] rounded-xl p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-serif text-xl font-semibold text-[#161615]">
                Assign Admin Access Separately
              </h2>
              <p className="text-xs text-[#6B665D] leading-relaxed">
                Signed-in Google accounts appear below automatically with their extracted full name and email. Assign or revoke administrator access independently of customer profiles.
              </p>
            </div>

            <form onSubmit={handleManualGrantAdmin} className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <input
                type="text"
                value={manualAdminUid}
                onChange={(e) => setManualAdminUid(e.target.value)}
                placeholder="Firebase User UID"
                aria-label="Firebase User UID"
                className="px-3.5 py-2 text-xs font-mono bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
              />
              <input
                type="email"
                value={manualAdminEmail}
                onChange={(e) => setManualAdminEmail(e.target.value)}
                placeholder="User Email Address"
                aria-label="User Email Address"
                className="px-3.5 py-2 text-xs bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Grant Admin by UID</span>
              </button>
            </form>
          </div>

          <div className="bg-white border border-[#E5E1D8] rounded-xl overflow-hidden">
            {usersLoading ? (
              <div className="p-8 text-center text-sm text-[#6B665D]">
                Loading registered user accounts...
              </div>
            ) : usersList.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Users className="w-7 h-7 text-[#8A8479] mx-auto" strokeWidth={1.5} />
                <p className="font-serif text-lg font-semibold text-[#161615]">No registered accounts yet</p>
                <p className="text-xs text-[#6B665D]">
                  Users who sign in with Google will have their full name and email saved here.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List for Users */}
                <div className="md:hidden divide-y divide-[#ECE8DF]">
                  {usersList.map((usr) => {
                    const isPrimaryOwner = isBootstrappedAdminEmail(usr.email);
                    const isAssignedAdmin = adminsList.some((a) => a.uid === usr.uid);
                    const hasAdminAccess = isPrimaryOwner || isAssignedAdmin;

                    return (
                      <div key={usr.uid} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-medium text-sm text-[#161615] truncate">{usr.fullName}</p>
                            <p className="text-xs font-mono text-[#5A5751] truncate">{usr.email}</p>
                          </div>
                          <span className="text-xs shrink-0">
                            {isPrimaryOwner ? (
                              <span className="font-medium text-[#B83B28]">Primary Admin</span>
                            ) : isAssignedAdmin ? (
                              <span className="font-medium text-[#1E6B47]">Assigned Admin</span>
                            ) : (
                              <span className="text-[#6B665D]">Customer</span>
                            )}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="text-[11px] font-mono text-[#8A8479] truncate max-w-[140px]">
                              {usr.uid}
                            </span>
                            {!hasAdminAccess && (
                              <span
                                className={`text-[11px] font-mono ${
                                  usr.termsAccepted ? 'text-[#1E6B47]' : 'text-[#8A8479]'
                                }`}
                              >
                                {usr.termsAccepted
                                  ? `Terms v${usr.termsAcceptedVersion ?? 1}`
                                  : 'Terms pending'}
                              </span>
                            )}
                          </div>
                          {!isPrimaryOwner && (
                            <button
                              type="button"
                              disabled={roleUpdatingUid === usr.uid}
                              onClick={() => void handleToggleAdminRole(usr, hasAdminAccess)}
                              className={`px-3 min-h-[36px] text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                                hasAdminAccess
                                  ? 'border-[#EBC5BE] text-[#B83B28] hover:bg-[#FDF2F0]'
                                  : 'border-[#D8D3C8] text-[#161615] hover:bg-[#161615] hover:text-white'
                              }`}
                            >
                              {roleUpdatingUid === usr.uid
                                ? 'Updating...'
                                : hasAdminAccess
                                ? 'Revoke Admin'
                                : 'Assign Admin'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table for Users */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E1D8] bg-[#FAF8F4] text-xs font-semibold text-[#5A5751]">
                        <th className="py-3.5 px-4">Full Name</th>
                        <th className="py-3.5 px-4">Email Address</th>
                        <th className="py-3.5 px-4">UID</th>
                        <th className="py-3.5 px-4">Terms</th>
                        <th className="py-3.5 px-4">Role</th>
                        <th className="py-3.5 px-4 text-right">Admin Assignment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECE8DF] text-sm">
                      {usersList.map((usr) => {
                        const isPrimaryOwner = isBootstrappedAdminEmail(usr.email);
                        const isAssignedAdmin = adminsList.some((a) => a.uid === usr.uid);
                        const hasAdminAccess = isPrimaryOwner || isAssignedAdmin;

                        return (
                          <tr key={usr.uid} className="hover:bg-[#FAF8F4] transition-colors">
                            <td className="py-3.5 px-4 font-medium text-[#161615]">
                              {usr.fullName}
                            </td>
                            <td className="py-3.5 px-4 text-xs font-mono text-[#45423D]">
                              {usr.email}
                            </td>
                            <td className="py-3.5 px-4 text-xs font-mono text-[#736E65] max-w-[160px] truncate">
                              {usr.uid}
                            </td>
                            <td className="py-3.5 px-4 text-xs font-mono">
                              {hasAdminAccess ? (
                                <span className="text-[#736E65]">Exempt (Admin)</span>
                              ) : usr.termsAccepted ? (
                                <span className="text-[#1E6B47]">
                                  v{usr.termsAcceptedVersion ?? 1}.0 Accepted
                                </span>
                              ) : (
                                <span className="text-[#8A8479]">Pending</span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-xs">
                              {isPrimaryOwner ? (
                                <span className="font-medium text-[#B83B28]">Primary Admin</span>
                              ) : isAssignedAdmin ? (
                                <span className="font-medium text-[#1E6B47]">Assigned Admin</span>
                              ) : (
                                <span className="text-[#6B665D]">Customer</span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              {isPrimaryOwner ? (
                                <span className="text-xs text-[#8A8479]">Owner Account</span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={roleUpdatingUid === usr.uid}
                                  onClick={() => void handleToggleAdminRole(usr, hasAdminAccess)}
                                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                                    hasAdminAccess
                                      ? 'border-[#EBC5BE] text-[#B83B28] hover:bg-[#FDF2F0]'
                                      : 'border-[#D8D3C8] text-[#161615] hover:bg-[#161615] hover:text-white'
                                  }`}
                                >
                                  {roleUpdatingUid === usr.uid
                                    ? 'Updating...'
                                    : hasAdminAccess
                                    ? 'Revoke Admin'
                                    : 'Assign Admin'}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* Storefront Buying Options & Retailer Link Settings Tab */}
      {activeTab === 'settings' && (
        <section aria-label="Buying Options Settings">
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-6"
          >
            <div className="space-y-1 border-b border-[#ECE8DF] pb-4">
              <h2 className="font-serif text-2xl font-semibold text-[#161615]">
                Book Hero Buying Options &amp; Retailer Labels
              </h2>
              <p className="text-xs text-[#6B665D] leading-relaxed">
                Customize the button labels used when direct purchase URLs are provided on a book. Books without explicit buying links will automatically hide purchase buttons so readers are never sent to retailer search pages.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Primary External Link (Amazon) */}
              <div className="p-5 rounded-xl border border-[#E5E1D8] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-lg font-semibold text-[#161615]">
                    Option 1 · Amazon Label
                  </h3>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#161615] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsForm.amazonEnabled}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, amazonEnabled: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#B83B28]"
                    />
                    <span>Enabled</span>
                  </label>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-amazon-label" className="block text-xs font-medium text-[#45423D]">
                    Button Label *
                  </label>
                  <input
                    id="set-amazon-label"
                    type="text"
                    maxLength={80}
                    required={settingsForm.amazonEnabled}
                    value={settingsForm.amazonLabel}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, amazonLabel: e.target.value })
                    }
                    placeholder="Buy on Amazon"
                    className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>
              </div>

              {/* Second Customizable External Link */}
              <div className="p-5 rounded-xl border border-[#E5E1D8] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-lg font-semibold text-[#161615]">
                    Option 2 · Secondary Retailer Label
                  </h3>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#161615] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsForm.secondaryEnabled}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, secondaryEnabled: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#B83B28]"
                    />
                    <span>Enabled</span>
                  </label>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-secondary-label" className="block text-xs font-medium text-[#45423D]">
                    Button Label *
                  </label>
                  <input
                    id="set-secondary-label"
                    type="text"
                    maxLength={80}
                    required={settingsForm.secondaryEnabled}
                    value={settingsForm.secondaryLabel}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, secondaryLabel: e.target.value })
                    }
                    placeholder="Buy on Bookshop.org"
                    className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>
              </div>
            </div>

            {/* Contact Email & Social Media Visibility / URLs */}
            <div className="p-5 rounded-xl border border-[#E5E1D8] space-y-5">
              <div className="space-y-1">
                <h3 className="font-serif text-lg font-semibold text-[#161615]">
                  Contact Email &amp; Social Media Channels
                </h3>
                <p className="text-xs text-[#6B665D]">
                  Toggle any social platform on or off to show or hide it across the footer, About Us, and Contact pages. Additional platforms remain hidden until enabled with a valid URL.
                </p>
              </div>

              <div className="space-y-1.5 max-w-md">
                <label htmlFor="set-contact-email" className="block text-xs font-medium text-[#45423D]">
                  Editorial Contact Email
                </label>
                <input
                  id="set-contact-email"
                  type="email"
                  maxLength={160}
                  value={settingsForm.contactEmail}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, contactEmail: e.target.value })
                  }
                  placeholder="press@h1publishing.com"
                  className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {SOCIAL_PLATFORMS.map((platform) => {
                  const enabled = Boolean(settingsForm[platform.enabledKey]);
                  const urlValue = String(settingsForm[platform.urlKey] ?? '');
                  return (
                    <div
                      key={platform.id}
                      className={`p-3.5 rounded-lg border space-y-2.5 transition-colors ${
                        enabled
                          ? 'border-[#D8D3C8] bg-[#FAF8F4]'
                          : 'border-[#ECE8DF] bg-white opacity-85'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#161615]">
                          {platform.label}
                        </span>
                        <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={enabled}
                            onChange={(e) =>
                              setSettingsForm({
                                ...settingsForm,
                                [platform.enabledKey]: e.target.checked,
                              })
                            }
                            className="w-4 h-4 accent-[#B83B28]"
                          />
                          <span className={enabled ? 'text-[#1E6B47]' : 'text-[#736E65]'}>
                            {enabled ? 'Shown' : 'Hidden'}
                          </span>
                        </label>
                      </div>

                      <input
                        type="text"
                        maxLength={600}
                        aria-label={`${platform.label} URL`}
                        value={urlValue}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            [platform.urlKey]: e.target.value,
                          })
                        }
                        placeholder={platform.placeholder}
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Book Hero & Edition Modal Customization */}
            <div className="p-5 rounded-xl border border-[#E5E1D8] space-y-5">
              <div className="space-y-1">
                <h3 className="font-serif text-lg font-semibold text-[#161615]">
                  Book Hero &amp; Modal Customization
                </h3>
                <p className="text-xs text-[#6B665D]">
                  Customize how the full-viewport book cover hero frames its typography, action buttons, and optional interactive edition modal.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="set-hero-style" className="block text-xs font-medium text-[#45423D]">
                    Hero Layout Mode
                  </label>
                  <select
                    id="set-hero-style"
                    value={settingsForm.heroStyle}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        heroStyle: e.target.value as HeroStyleOption,
                      })
                    }
                    className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  >
                    <option value="editorial">Editorial Bottom Composition</option>
                    <option value="modal">Centered Translucent Glass Modal</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-hero-scrim" className="block text-xs font-medium text-[#45423D]">
                    Default Cover Scrim Contrast
                  </label>
                  <select
                    id="set-hero-scrim"
                    value={settingsForm.heroScrim}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        heroScrim: e.target.value as HeroScrimOption,
                      })
                    }
                    className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  >
                    <option value="light">Light Scrim</option>
                    <option value="balanced">Balanced Editorial Scrim</option>
                    <option value="deep">Deep Contrast Scrim</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="set-hero-explore-action" className="block text-xs font-medium text-[#45423D]">
                    Primary Button Action
                  </label>
                  <select
                    id="set-hero-explore-action"
                    value={settingsForm.heroExploreAction}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        heroExploreAction: e.target.value as HeroExploreActionOption,
                      })
                    }
                    className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  >
                    <option value="scroll">Scroll to Book Dossier</option>
                    <option value="modal">Open Quick Edition Modal</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-3.5 rounded-lg border border-[#ECE8DF] bg-[#FAF8F4] space-y-2">
                  <span className="block text-xs font-semibold text-[#161615]">
                    Primary CTA Label
                  </span>
                  <input
                    type="text"
                    maxLength={60}
                    aria-label="Primary CTA Label"
                    value={settingsForm.heroExploreLabel}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, heroExploreLabel: e.target.value })
                    }
                    placeholder="Explore the Book"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>

                <div className="p-3.5 rounded-lg border border-[#ECE8DF] bg-[#FAF8F4] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#161615]">
                      Author Button
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settingsForm.heroShowAuthorBtn}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            heroShowAuthorBtn: e.target.checked,
                          })
                        }
                        className="w-3.5 h-3.5 accent-[#B83B28]"
                      />
                      <span>Show</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    maxLength={60}
                    aria-label="Author Button Label"
                    value={settingsForm.heroAuthorBtnLabel}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, heroAuthorBtnLabel: e.target.value })
                    }
                    placeholder="Meet the Author"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>

                <div className="p-3.5 rounded-lg border border-[#ECE8DF] bg-[#FAF8F4] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#161615]">
                      Hero Buy Button
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settingsForm.heroShowMoreBtn}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            heroShowMoreBtn: e.target.checked,
                          })
                        }
                        className="w-3.5 h-3.5 accent-[#B83B28]"
                      />
                      <span>Show</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    maxLength={60}
                    aria-label="Hero Buy Button Label"
                    value={settingsForm.heroMoreBtnLabel}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, heroMoreBtnLabel: e.target.value })
                    }
                    placeholder="Buy Book"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1 text-xs font-medium text-[#161615]">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={settingsForm.heroShowMeta}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, heroShowMeta: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#B83B28]"
                  />
                  <span>Show Genre · Year · Publisher Line</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={settingsForm.heroShowDescription}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        heroShowDescription: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[#B83B28]"
                  />
                  <span>Show Description Excerpt in Hero</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#ECE8DF]">
              <button
                type="submit"
                disabled={savingAll}
                className="px-5 py-2.5 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer"
              >
                {savingAll ? 'Saving All...' : 'Save All Changes'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Terms & Conditions Markdown Editor Tab */}
      {activeTab === 'terms' && (
        <section aria-label="Terms and Conditions Editor">
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECE8DF] pb-4">
              <div className="space-y-1">
                <h2 className="font-serif text-2xl font-semibold text-[#161615]">
                  Terms &amp; Conditions (Markdown)
                </h2>
                <p className="text-xs text-[#6B665D] leading-relaxed">
                  Edit the public <span className="font-mono text-[#161615]">/terms</span> page and the post-sign-in agreement shown to new non-admin readers. Verified Administrator accounts bypass this prompt automatically.
                </p>
              </div>

              <button
                type="submit"
                disabled={savingAll}
                className="px-4 py-2 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {savingAll ? 'Saving All...' : 'Save All Changes'}
              </button>
            </div>

            {/* Visibility & Sign-In Prompt Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex items-start gap-3 p-4 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={settingsForm.termsEnabled}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      termsEnabled: e.target.checked,
                    }))
                  }
                  className="mt-0.5 w-4 h-4 accent-[#B83B28]"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium text-[#161615]">
                    Enable Public /terms Page
                  </span>
                  <span className="block text-xs text-[#6B665D]">
                    Makes the full Terms &amp; Conditions readable at h1publishing.com/terms and from Footer links.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 p-4 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={settingsForm.termsRequiredForNewUsers}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      termsRequiredForNewUsers: e.target.checked,
                    }))
                  }
                  className="mt-0.5 w-4 h-4 accent-[#B83B28]"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium text-[#161615]">
                    Prompt New Non-Admin Users After Google Sign-In
                  </span>
                  <span className="block text-xs text-[#6B665D]">
                    Requires new reader accounts (and accounts behind the current version) to accept before continuing. Ignored for admins.
                  </span>
                </span>
              </label>
            </div>

            {/* Title, Effective Date & Version Bump */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-5 space-y-1.5">
                <label htmlFor="terms-title" className="block text-xs font-medium text-[#45423D]">
                  Document Title *
                </label>
                <input
                  id="terms-title"
                  type="text"
                  required
                  maxLength={160}
                  value={settingsForm.termsTitle}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, termsTitle: e.target.value }))
                  }
                  placeholder="Terms & Conditions"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                />
              </div>

              <div className="md:col-span-3 space-y-1.5">
                <label htmlFor="terms-date" className="block text-xs font-medium text-[#45423D]">
                  Effective / Updated Date
                </label>
                <input
                  id="terms-date"
                  type="date"
                  maxLength={40}
                  value={settingsForm.termsUpdatedDate}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, termsUpdatedDate: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                />
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label htmlFor="terms-version" className="block text-xs font-medium text-[#45423D]">
                  Version #
                </label>
                <input
                  id="terms-version"
                  type="number"
                  min={1}
                  max={10000}
                  value={settingsForm.termsVersion}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      termsVersion: Math.max(1, Math.min(10000, Number(e.target.value) || 1)),
                    }))
                  }
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                />
              </div>

              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={() =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      termsVersion: Math.min(10000, (prev.termsVersion || 1) + 1),
                      termsUpdatedDate: new Date().toISOString().slice(0, 10),
                    }))
                  }
                  title="Increment version number so existing non-admin readers are prompted to accept the updated terms"
                  className="w-full px-3 py-2.5 text-xs font-medium border border-[#D8D3C8] bg-[#F3F1EC] hover:bg-[#E7E3D8] text-[#161615] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Bump Version
                </button>
              </div>
            </div>

            {/* Markdown Toolbar & Editor */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => insertTermsMarkdownSnippet('## ', '', 'Section Heading')}
                    className="px-2.5 py-1 text-xs font-mono bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                  >
                    H2
                  </button>
                  <button
                    type="button"
                    onClick={() => insertTermsMarkdownSnippet('### ', '', 'Subsection')}
                    className="px-2.5 py-1 text-xs font-mono bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                  >
                    H3
                  </button>
                  <button
                    type="button"
                    onClick={() => insertTermsMarkdownSnippet('**', '**', 'bold clause')}
                    className="px-2.5 py-1 text-xs font-semibold bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                  >
                    B
                  </button>
                  <button
                    type="button"
                    onClick={() => insertTermsMarkdownSnippet('*', '*', 'emphasized text')}
                    className="px-2.5 py-1 text-xs italic bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                  >
                    I
                  </button>
                  <button
                    type="button"
                    onClick={() => insertTermsMarkdownSnippet('\n- ', '', 'Policy bullet')}
                    className="px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                  >
                    List
                  </button>
                  <button
                    type="button"
                    onClick={() => insertTermsMarkdownSnippet('\n> ', '', 'Important notice')}
                    className="px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                  >
                    Quote
                  </button>
                  <button
                    type="button"
                    onClick={() => insertTermsMarkdownSnippet('[', '](/books)', 'Browse Books')}
                    className="px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                  >
                    Link
                  </button>
                  <button
                    type="button"
                    onClick={() => insertTermsMarkdownSnippet('\n---\n', '', '')}
                    className="px-2.5 py-1 text-xs bg-[#F3F1EC] hover:bg-[#E7E3D8] rounded cursor-pointer"
                  >
                    Divider
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        termsTitle: 'Terms & Conditions',
                        termsContent: DEFAULT_TERMS_CONTENT,
                      }))
                    }
                    className="px-2.5 py-1 text-xs border border-[#D8D3C8] text-[#5A5751] hover:bg-[#F3F1EC] rounded cursor-pointer ml-1"
                  >
                    Reset Default Copy
                  </button>
                </div>

                <div className="inline-flex p-0.5 bg-[#EFECE5] rounded-lg text-xs">
                  {(['split', 'write', 'preview'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setTermsEditorMode(mode)}
                      className={`px-2.5 py-1 rounded-md capitalize cursor-pointer ${
                        termsEditorMode === mode
                          ? 'bg-white text-[#161615] font-medium shadow-xs'
                          : 'text-[#5A5751]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className={`grid gap-4 ${
                  termsEditorMode === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
                }`}
              >
                {termsEditorMode !== 'preview' && (
                  <textarea
                    ref={termsTextareaRef}
                    rows={16}
                    required
                    maxLength={15000}
                    value={settingsForm.termsContent}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({ ...prev, termsContent: e.target.value }))
                    }
                    aria-label="Terms and Conditions Markdown content"
                    placeholder="Write Terms & Conditions in Markdown..."
                    className="w-full p-4 text-sm font-mono leading-relaxed bg-[#FAFAF8] border border-[#D8D3C8] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                )}

                {termsEditorMode !== 'write' && (
                  <div className="p-5 rounded-xl border border-[#E5E1D8] bg-[#FAF8F4] max-h-[460px] overflow-y-auto">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#736E65] mb-3 pb-2 border-b border-[#E5E1D8]">
                      Live Public /terms Preview · v{settingsForm.termsVersion || 1}.0
                    </p>
                    <MarkdownRenderer content={settingsForm.termsContent} />
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#ECE8DF]">
              <button
                type="submit"
                disabled={savingAll}
                className="px-5 py-2.5 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer"
              >
                {savingAll ? 'Saving All...' : 'Save All Changes'}
              </button>
            </div>
          </form>
        </section>
      )}
    </main>
  );
};
