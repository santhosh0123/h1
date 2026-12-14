import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Database,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  LayoutGrid,
  LogOut,
  Newspaper,
  Plus,
  Settings as SettingsIcon,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { STUDIO_IMAGE_PRESETS } from '../data/catalogSeed';
import { isBootstrappedAdminEmail } from '../lib/firebase';
import {
  assignAdminRole,
  createNewsPost,
  createProduct,
  deleteNewsPost,
  deleteProduct,
  fetchAllAdmins,
  fetchAllUsersAdmin,
  NewsPostInput,
  ProductInput,
  revokeAdminRole,
  saveStorefrontSettings,
  updateNewsPost,
  updateProduct,
} from '../services/firestoreService';
import {
  AdminRecord,
  BookHeroScrimOption,
  BookProduct,
  DEFAULT_CATEGORIES,
  DEFAULT_PRODUCTION_SPECS,
  HeroExploreActionOption,
  HeroScrimOption,
  HeroStyleOption,
  NewsPost,
  ProductionSpecItem,
  StorefrontSettings,
  UserAccount,
} from '../types/store';
import { SOCIAL_PLATFORMS } from '../utils/socialLinks';
import { BookImage } from './BookImage';
import { MarkdownRenderer } from './MarkdownRenderer';

interface AdminPortalProps {
  currentUser: User | null;
  isAdmin: boolean;
  authLoading: boolean;
  products: BookProduct[];
  hasCloudProducts: boolean;
  newsPosts: NewsPost[];
  hasCloudNews: boolean;
  storefrontSettings: StorefrontSettings;
  initialTab?: 'catalog' | 'carousel' | 'news' | 'users' | 'settings';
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
  description: string;
  regularPriceStr: string;
  offerPriceStr: string;
  category: string;
  images: string[];
  isActive: boolean;
  author: string;
  isbn: string;
  format: string;
  pagesStr: string;
  publicationYearStr: string;
  publisher: string;
  amazonUrl: string;
  secondaryUrl: string;
  showProductionSpecs: boolean;
  productionSpecs: ProductionSpecItem[];
  heroEyebrow: string;
  heroSubtitle: string;
  heroScrim: BookHeroScrimOption;
}

const EMPTY_FORM_STATE: ProductFormState = {
  title: '',
  description: '',
  regularPriceStr: '48',
  offerPriceStr: '38',
  category: DEFAULT_CATEGORIES[0],
  images: [STUDIO_IMAGE_PRESETS[0].url],
  isActive: true,
  author: '',
  isbn: '',
  format: 'Linen Hardcover',
  pagesStr: '240',
  publicationYearStr: '2026',
  publisher: 'h1 Publishing',
  amazonUrl: '',
  secondaryUrl: '',
  showProductionSpecs: true,
  productionSpecs: DEFAULT_PRODUCTION_SPECS.map((item) => ({ ...item })),
  heroEyebrow: '',
  heroSubtitle: '',
  heroScrim: 'default',
};

function formatErrorMessage(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message) as {
      error?: string;
      path?: string;
      operationType?: string;
    };
    if (parsed && typeof parsed.error === 'string') {
      return `${parsed.error}${parsed.path ? ` (${parsed.path})` : ''}`;
    }
  } catch {
    // Plain error message
  }
  return err.message || fallback;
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
  hasCloudProducts,
  newsPosts,
  hasCloudNews,
  storefrontSettings,
  initialTab = 'catalog',
  onSignInGoogle,
  onSignOut,
  onRefreshCatalog,
  onSeedCatalog,
  onRefreshNews,
  onSeedNews,
  onSettingsUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<'catalog' | 'carousel' | 'news' | 'users' | 'settings'>(
    initialTab
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM_STATE);
  const [newImageUrl, setNewImageUrl] = useState('');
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

  const [usersList, setUsersList] = useState<UserAccount[]>([]);
  const [adminsList, setAdminsList] = useState<AdminRecord[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [manualAdminUid, setManualAdminUid] = useState('');
  const [manualAdminEmail, setManualAdminEmail] = useState('');
  const [roleUpdatingUid, setRoleUpdatingUid] = useState<string | null>(null);

  const [carouselDraftIds, setCarouselDraftIds] = useState<string[]>(
    storefrontSettings.carouselBookIds || []
  );
  const [savingCarousel, setSavingCarousel] = useState(false);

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
    heroMoreBtnLabel: storefrontSettings.heroMoreBtnLabel,
    heroShowMeta: storefrontSettings.heroShowMeta,
    heroShowDescription: storefrontSettings.heroShowDescription,
    carouselBookIds: storefrontSettings.carouselBookIds || [],
  });
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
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
      heroMoreBtnLabel: storefrontSettings.heroMoreBtnLabel,
      heroShowMeta: storefrontSettings.heroShowMeta,
      heroShowDescription: storefrontSettings.heroShowDescription,
      carouselBookIds: storefrontSettings.carouselBookIds || [],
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
    setForm(EMPTY_FORM_STATE);
    setNewImageUrl('');
    setErrorMsg(null);
    setActiveTab('catalog');
    setFormOpen(true);
  };

  const openEditForm = (book: BookProduct) => {
    setEditingId(book.id);
    setForm({
      title: book.title,
      description: book.description,
      regularPriceStr: String(book.regularPrice || 48),
      offerPriceStr: String(book.offerPrice || 38),
      category: book.category,
      images: book.images.length > 0 ? [...book.images] : [STUDIO_IMAGE_PRESETS[0].url],
      isActive: book.isActive,
      author: book.author || '',
      isbn: book.isbn || '',
      format: book.format || '',
      pagesStr: book.pages ? String(book.pages) : '',
      publicationYearStr: book.publicationYear ? String(book.publicationYear) : '2026',
      publisher: book.publisher || 'h1 Publishing',
      amazonUrl: book.amazonUrl || '',
      secondaryUrl: book.secondaryUrl || '',
      showProductionSpecs: book.showProductionSpecs !== false,
      productionSpecs:
        book.productionSpecs !== undefined
          ? book.productionSpecs.map((item) => ({ ...item }))
          : DEFAULT_PRODUCTION_SPECS.map((item) => ({ ...item })),
      heroEyebrow: book.heroEyebrow || '',
      heroSubtitle: book.heroSubtitle || '',
      heroScrim: book.heroScrim || 'default',
    });
    setNewImageUrl('');
    setErrorMsg(null);
    setActiveTab('catalog');
    setFormOpen(true);
  };

  const addImageToForm = (url: string) => {
    const trimmed = url.trim();
    if (!trimmed) return;
    if (trimmed.length > 2000) {
      setErrorMsg('Image URL must be 2,000 characters or fewer.');
      return;
    }
    if (form.images.length >= 10) {
      setErrorMsg('Maximum 10 images allowed per product.');
      return;
    }
    setForm((prev) => ({ ...prev, images: [...prev.images, trimmed] }));
    setNewImageUrl('');
    setErrorMsg(null);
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

    if (!form.title.trim()) {
      setErrorMsg('Book title is required.');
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
    if (form.images.length === 0) {
      setErrorMsg('Please attach at least one cover image.');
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

    const payload: ProductInput = {
      title: form.title.trim(),
      description: form.description.trim(),
      regularPrice,
      offerPrice,
      category: resolvedCategory,
      images: form.images,
      isActive: form.isActive,
      author: form.author.trim() || undefined,
      isbn: form.isbn.trim() || undefined,
      format: form.format.trim() || undefined,
      pages: parsedPages,
      publicationYear: parsedYear,
      publisher: form.publisher.trim() || 'h1 Publishing',
      amazonUrl: form.amazonUrl.trim() || undefined,
      secondaryUrl: form.secondaryUrl.trim() || undefined,
      showProductionSpecs: form.showProductionSpecs,
      productionSpecs: cleanedProductionSpecs,
      heroEyebrow: form.heroEyebrow.trim() || undefined,
      heroSubtitle: form.heroSubtitle.trim() || undefined,
      heroScrim: form.heroScrim,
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
        description: book.description,
        regularPrice: book.regularPrice,
        offerPrice: book.offerPrice,
        category: book.category,
        images: book.images,
        isActive: !book.isActive,
        author: book.author,
        isbn: book.isbn,
        format: book.format,
        pages: book.pages,
        publicationYear: book.publicationYear,
        publisher: book.publisher,
        amazonUrl: book.amazonUrl,
        secondaryUrl: book.secondaryUrl,
        showProductionSpecs: book.showProductionSpecs,
        productionSpecs: book.productionSpecs,
        heroEyebrow: book.heroEyebrow,
        heroSubtitle: book.heroSubtitle,
        heroScrim: book.heroScrim,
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

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);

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

    setSavingSettings(true);
    try {
      const saved = await saveStorefrontSettings({
        ...settingsForm,
        carouselBookIds: carouselDraftIds,
      });
      onSettingsUpdated(saved);
      setFeedback('Saved buying options, contact email, social links, and carousel settings.');
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Failed to save storefront settings.'));
    } finally {
      setSavingSettings(false);
    }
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

  const handleSaveCarousel = async (overrideIds?: string[]) => {
    setErrorMsg(null);
    setFeedback(null);
    setSavingCarousel(true);
    const nextIds = overrideIds ?? carouselDraftIds;
    try {
      const saved = await saveStorefrontSettings({
        ...settingsForm,
        carouselBookIds: nextIds,
      });
      setCarouselDraftIds(saved.carouselBookIds);
      onSettingsUpdated(saved);
      setFeedback(
        saved.carouselBookIds.length > 0
          ? `Home carousel updated with ${saved.carouselBookIds.length} selected ${
              saved.carouselBookIds.length === 1 ? 'book' : 'books'
            }.`
          : 'Home carousel set to automatically show current active books.'
      );
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Failed to save home carousel selection.'));
    } finally {
      setSavingCarousel(false);
    }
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
          {!hasCloudProducts && (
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
          <span>Home Carousel ({carouselDraftIds.length || 'Auto'})</span>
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
          className="p-3.5 rounded-lg bg-[#FDF2F0] border border-[#EBC5BE] text-sm text-[#9F3120]"
        >
          {errorMsg}
        </div>
      )}

      {/* Create / Edit Product Panel */}
      {formOpen && activeTab === 'catalog' && (
        <form
          onSubmit={handleSaveProduct}
          className="bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between border-b border-[#ECE8DF] pb-4">
            <h2 className="font-serif text-2xl font-semibold text-[#161615]">
              {editingId ? 'Edit Edition' : 'Add New Book Edition'}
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label htmlFor="prod-title" className="block text-xs font-medium text-[#45423D]">
                Title *
              </label>
              <input
                id="prod-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Architecture of Light"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prod-author" className="block text-xs font-medium text-[#45423D]">
                Author / Editor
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

            {/* Direct Category Input + Quick-Pick Existing Categories */}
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

            <div className="grid grid-cols-2 gap-4">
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

          <div className="space-y-1.5">
            <label htmlFor="prod-desc" className="block text-xs font-medium text-[#45423D]">
              Description *
            </label>
            <textarea
              id="prod-desc"
              rows={4}
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Synopsis, paper weight, binding craftsmanship, and edition notes..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
            />
          </div>

          {/* Multiple Images Manager (First image becomes the full-screen Hero Background) */}
          <div className="space-y-3 border-t border-[#ECE8DF] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-[#45423D]">
                Cover &amp; Interior Plates ({form.images.length} / 10) — First image is used as the full-screen Hero Background *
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

            <div className="flex gap-2">
              <input
                type="text"
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                placeholder="Paste image URL (https://... or /src/assets/images/...)"
                className="flex-1 px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
              />
              <button
                type="button"
                onClick={() => addImageToForm(newImageUrl)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#161615] text-white rounded-lg hover:bg-[#2A2A28] whitespace-nowrap cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Add Image</span>
              </button>
            </div>

            {form.images.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 pt-2">
                {form.images.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className="relative group rounded-lg border border-[#E5E1D8] bg-[#F3F1EC] overflow-hidden aspect-[3/4]"
                  >
                    <BookImage
                      src={url}
                      alt={`Product preview ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeImageFromForm(idx)}
                      aria-label={`Remove image ${idx + 1}`}
                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-md bg-black/70 text-white flex items-center justify-center hover:bg-[#B83B28] transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Per-Book Production & Archival Highlights Box */}
          <div className="space-y-4 border-t border-[#ECE8DF] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="font-serif text-lg font-semibold text-[#161615]">
                  Production &amp; Archival Highlights Card
                </h3>
                <p className="text-xs text-[#6B665D]">
                  Customize the production rows shown beside the synopsis on this book&apos;s page, or hide the card completely.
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
                    No rows added — the Production &amp; Archival Standards card will be omitted on this book page. Click &ldquo;Add Row&rdquo; or &ldquo;Reset to Defaults&rdquo; to include highlights.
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

          {/* Per-Book Hero Presentation Overrides */}
          <div className="space-y-4 border-t border-[#ECE8DF] pt-5">
            <div className="space-y-0.5">
              <h3 className="font-serif text-lg font-semibold text-[#161615]">
                Book Hero Overrides (Optional)
              </h3>
              <p className="text-xs text-[#6B665D]">
                Tailor the eyebrow label, shorter cover blurb, or backdrop overlay darkness specifically for this book&apos;s hero screen.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="prod-hero-eyebrow" className="block text-xs font-medium text-[#45423D]">
                  Custom Hero Eyebrow
                </label>
                <input
                  id="prod-hero-eyebrow"
                  type="text"
                  maxLength={160}
                  value={form.heroEyebrow}
                  onChange={(e) => setForm({ ...form, heroEyebrow: e.target.value })}
                  placeholder="e.g. Autumn Monograph Series · First Printing"
                  className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="prod-hero-scrim" className="block text-xs font-medium text-[#45423D]">
                  Hero Backdrop Scrim
                </label>
                <select
                  id="prod-hero-scrim"
                  value={form.heroScrim}
                  onChange={(e) =>
                    setForm({ ...form, heroScrim: e.target.value as BookHeroScrimOption })
                  }
                  className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                >
                  <option value="default">Use Global Hero Setting</option>
                  <option value="light">Light Scrim (Brighter Artwork)</option>
                  <option value="balanced">Balanced Editorial Scrim</option>
                  <option value="deep">Deep Scrim (High Text Contrast)</option>
                </select>
              </div>

              <div className="md:col-span-2 space-y-1.5">
                <label htmlFor="prod-hero-subtitle" className="block text-xs font-medium text-[#45423D]">
                  Short Hero Blurb (replaces long synopsis over the cover image)
                </label>
                <textarea
                  id="prod-hero-subtitle"
                  rows={2}
                  maxLength={600}
                  value={form.heroSubtitle}
                  onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })}
                  placeholder="Optional concise 1–2 sentence hook shown over the hero artwork..."
                  className="w-full px-3.5 py-2 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                />
              </div>
            </div>
          </div>

          {/* isActive Toggle + Submit */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#ECE8DF] pt-4">
            <label className="inline-flex items-center gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="w-4 h-4 accent-[#B83B28]"
              />
              <span className="text-sm font-medium text-[#161615]">
                isActive: {form.isActive ? 'Active (Visible on Storefront)' : 'Draft (Hidden from Storefront)'}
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
                {saving ? 'Saving...' : editingId ? 'Update Product' : 'Create Product'}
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
                            {book.author || 'h1 Publishing'}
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
                    disabled={savingCarousel}
                    onClick={() => void handleSaveCarousel([])}
                    className="px-3.5 py-2 text-xs font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] text-[#161615] cursor-pointer"
                  >
                    Reset to Auto
                  </button>
                )}
                <button
                  type="button"
                  disabled={savingCarousel}
                  onClick={() => void handleSaveCarousel()}
                  className="px-4 py-2 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer"
                >
                  {savingCarousel ? 'Saving Carousel...' : 'Save Home Carousel'}
                </button>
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
              {!hasCloudNews && (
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
                    Cover Image URL (optional)
                  </label>
                  <input
                    id="news-cover"
                    type="text"
                    maxLength={2000}
                    value={newsForm.coverImage}
                    onChange={(e) => setNewsForm({ ...newsForm, coverImage: e.target.value })}
                    placeholder="https://... or /src/assets/images/..."
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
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
                          <span className="text-[11px] font-mono text-[#8A8479] truncate max-w-[160px]">
                            {usr.uid}
                          </span>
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
                Book Hero Buying Options &amp; Retailer Links
              </h2>
              <p className="text-xs text-[#6B665D] leading-relaxed">
                Customize the external purchase buttons shown inside every book hero page. URL templates support{' '}
                <code className="font-mono bg-[#F3F1EC] px-1 py-0.5 rounded">{'{isbn}'}</code>,{' '}
                <code className="font-mono bg-[#F3F1EC] px-1 py-0.5 rounded">{'{title}'}</code>, and{' '}
                <code className="font-mono bg-[#F3F1EC] px-1 py-0.5 rounded">{'{author}'}</code> placeholders. You can also set custom per-book links on any product.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Primary External Link (Amazon) */}
              <div className="p-5 rounded-xl border border-[#E5E1D8] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-lg font-semibold text-[#161615]">
                    Option 1 · Amazon Link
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

                <div className="space-y-1.5">
                  <label htmlFor="set-amazon-url" className="block text-xs font-medium text-[#45423D]">
                    Default URL or Search Template
                  </label>
                  <input
                    id="set-amazon-url"
                    type="text"
                    maxLength={600}
                    value={settingsForm.amazonUrlTemplate}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, amazonUrlTemplate: e.target.value })
                    }
                    placeholder="https://www.amazon.com/s?k={isbn}"
                    className="w-full px-3.5 py-2 text-xs font-mono bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
                  />
                </div>
              </div>

              {/* Second Customizable External Link */}
              <div className="p-5 rounded-xl border border-[#E5E1D8] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-lg font-semibold text-[#161615]">
                    Option 2 · Custom Retailer Link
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

                <div className="space-y-1.5">
                  <label htmlFor="set-secondary-url" className="block text-xs font-medium text-[#45423D]">
                    Default URL or Search Template
                  </label>
                  <input
                    id="set-secondary-url"
                    type="text"
                    maxLength={600}
                    value={settingsForm.secondaryUrlTemplate}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        secondaryUrlTemplate: e.target.value,
                      })
                    }
                    placeholder="https://bookshop.org/beta-search?keywords={title}"
                    className="w-full px-3.5 py-2 text-xs font-mono bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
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
                      Publications Button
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
                    aria-label="Publications Button Label"
                    value={settingsForm.heroMoreBtnLabel}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, heroMoreBtnLabel: e.target.value })
                    }
                    placeholder="More Publications"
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
                disabled={savingSettings}
                className="px-5 py-2.5 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer"
              >
                {savingSettings ? 'Saving Settings...' : 'Save Storefront Settings'}
              </button>
            </div>
          </form>
        </section>
      )}
    </main>
  );
};
