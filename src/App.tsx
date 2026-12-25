import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { ArrowRight, Mail, Newspaper } from 'lucide-react';
import { AboutPage } from './components/AboutPage';
import { AccountPage } from './components/AccountPage';
import { AdminPortal } from './components/AdminPortal';
import { AuthorsPage } from './components/AuthorsPage';
import { BookCoverHero } from './components/BookCoverHero';
import { BooksIndexPage } from './components/BooksIndexPage';
import { CategoryCarousel } from './components/CategoryCarousel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { NewsPage } from './components/NewsPage';
import { ProductPage } from './components/ProductPage';
import { SocialLinksRow } from './components/SocialLinksRow';
import { TermsAcceptanceModal } from './components/TermsAcceptanceModal';
import { TermsPage } from './components/TermsPage';
import { PrivacyPage } from './components/PrivacyPage';
import { STARTER_CATALOG, STARTER_NEWS } from './data/catalogSeed';
import { auth, googleProvider } from './lib/firebase';
import {
  checkIsAdmin,
  DEFAULT_STOREFRONT_SETTINGS,
  fetchAllNewsAdmin,
  fetchAllProductsAdmin,
  fetchPublicNews,
  fetchPublicProducts,
  fetchStorefrontSettings,
  seedStarterCatalogToFirestore,
  seedStarterNewsToFirestore,
  syncUserAccountFromGoogle,
} from './services/firestoreService';
import {
  AppView,
  BookProduct,
  getAuthorPath,
  getBookSlug,
  InitialStorefrontData,
  NewsPost,
  slugifyAuthorName,
  StorefrontSettings,
  UserAccount,
} from './types/store';
import { findBookBySlug, parseAppUrl } from './utils/routing';
import { trackBookSelect, trackPageView } from './utils/analytics';
import { applyRouteSeo } from './utils/seo';
import { sanitizeContactEmail, sanitizeHrefTarget } from './utils/urlSanitizer';

export interface AppProps {
  initialPath?: string;
  initialData?: InitialStorefrontData;
}

function pushAppUrl(path: string) {
  if (typeof window === 'undefined') return;
  const [rawPath, hashPart] = path.split('#');
  const normalizedPath =
    rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath || '/';
  const nextUrl = hashPart ? `${normalizedPath}#${hashPart}` : normalizedPath;
  const currentUrl = `${window.location.pathname}${window.location.hash}`;
  if (currentUrl !== nextUrl) {
    window.history.pushState({}, '', nextUrl);
  }
}

function LoadFailedNotice({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="max-w-md mx-auto py-16 px-4 text-center space-y-4">
      <p className="text-sm text-[#5A5751]">
        {message} Please check your connection and try again.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center px-5 py-2.5 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors cursor-pointer"
      >
        Try Again
      </button>
    </div>
  );
}

export default function App({ initialPath, initialData }: AppProps = {}) {
  const initialRoute = useMemo(
    () =>
      parseAppUrl(
        initialPath ??
          (typeof window !== 'undefined'
            ? `${window.location.pathname}${window.location.hash}`
            : '/')
      ),
    [initialPath]
  );

  const [view, setView] = useState<AppView>(initialRoute.view);
  const [selectedBookSlug, setSelectedBookSlug] = useState<string | null>(
    initialRoute.bookSlug
  );
  const [selectedAuthorSlug, setSelectedAuthorSlug] = useState<string | null>(
    initialRoute.authorSlug
  );
  const [focusedNewsId, setFocusedNewsId] = useState<string | null>(
    initialRoute.focusedNewsId
  );
  const [homeShowcaseIndex, setHomeShowcaseIndex] = useState<number>(0);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [accountLookupFailed, setAccountLookupFailed] = useState<boolean>(false);
  const signInPendingRef = useRef<Promise<User | null> | null>(null);

  const [cloudProducts, setCloudProducts] = useState<BookProduct[]>(
    () => initialData?.products ?? []
  );
  const [hasCloudProducts, setHasCloudProducts] = useState<boolean>(() =>
    Boolean(initialData?.hasCloudProducts)
  );
  const [catalogLoading, setCatalogLoading] = useState<boolean>(
    () => !initialData?.productsLoaded
  );
  const [catalogError, setCatalogError] = useState<boolean>(false);
  const [cloudNews, setCloudNews] = useState<NewsPost[]>(
    () => initialData?.news ?? []
  );
  const [hasCloudNews, setHasCloudNews] = useState<boolean>(() =>
    Boolean(initialData?.hasCloudNews)
  );
  const [newsLoading, setNewsLoading] = useState<boolean>(() => !initialData?.newsLoaded);
  const [newsError, setNewsError] = useState<boolean>(false);
  const [adminInitialTab, setAdminInitialTab] = useState<
    'catalog' | 'carousel' | 'footer' | 'news' | 'terms' | 'users' | 'settings'
  >('catalog');
  const [storefrontSettings, setStorefrontSettings] = useState<StorefrontSettings>(
    () => initialData?.settings ?? DEFAULT_STOREFRONT_SETTINGS
  );
  const [settingsLoaded, setSettingsLoaded] = useState<boolean>(() =>
    Boolean(initialData?.settingsLoaded)
  );
  // Settings baked into the page can be days old, so admins may only save over a fresh copy
  const [settingsFresh, setSettingsFresh] = useState<boolean>(false);
  const storefrontSettingsRef = useRef<StorefrontSettings>(
    initialData?.settings ?? DEFAULT_STOREFRONT_SETTINGS
  );
  const settingsLoadedRef = useRef<boolean>(Boolean(initialData?.settingsLoaded));
  const settingsPromiseRef = useRef<Promise<StorefrontSettings> | null>(null);
  const hasHydratedProductsRef = useRef<boolean>(Boolean(initialData?.productsLoaded));
  const hasHydratedNewsRef = useRef<boolean>(Boolean(initialData?.newsLoaded));
  const authChangeIdRef = useRef<number>(0);
  const lastTrackedPathRef = useRef<string | null>(null);

  const loadStorefrontSettingsOnce = useCallback(() => {
    if (!settingsPromiseRef.current) {
      settingsPromiseRef.current = fetchStorefrontSettings().then(
        (loaded) => {
          storefrontSettingsRef.current = loaded;
          settingsLoadedRef.current = true;
          setStorefrontSettings(loaded);
          setSettingsLoaded(true);
          setSettingsFresh(true);
          return loaded;
        },
        (err) => {
          // Forget the failure so the next call tries again
          settingsPromiseRef.current = null;
          throw err;
        }
      );
    }
    return settingsPromiseRef.current;
  }, []);

  useEffect(() => {
    storefrontSettingsRef.current = storefrontSettings;
  }, [storefrontSettings]);

  // Sync URL back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseAppUrl(`${window.location.pathname}${window.location.hash}`);
      setView(parsed.view);
      setSelectedBookSlug(parsed.bookSlug);
      setSelectedAuthorSlug(parsed.authorSlug);
      setFocusedNewsId(parsed.focusedNewsId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Auth listener: verify admin role first, then sync Google account (skipping profile creation until new non-admin users accept Terms)
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      authChangeIdRef.current += 1;
      const changeId = authChangeIdRef.current;
      // True once the user has signed out or switched accounts while lookups were running
      const isStale = () => !active || changeId !== authChangeIdRef.current;
      setCurrentUser(user);
      setAccountLookupFailed(false);
      if (user) {
        // Role and terms status are unknown until the lookups below finish
        setAuthLoading(true);
        try {
          const [adminFlag, activeSettings] = await Promise.all([
            checkIsAdmin(user.uid, user.email, user.emailVerified),
            settingsLoadedRef.current
              ? Promise.resolve(storefrontSettingsRef.current)
              : loadStorefrontSettingsOnce().catch(() => null),
          ]);
          const syncedAccount = await syncUserAccountFromGoogle(user, {
            skipAutoCreateIfMissing:
              !adminFlag && (activeSettings?.termsRequiredForNewUsers ?? true),
          });
          if (isStale()) return;
          setIsAdmin(adminFlag);
          setUserAccount(syncedAccount);
        } catch {
          if (isStale()) return;
          setUserAccount(null);
          setIsAdmin(false);
          setAccountLookupFailed(true);
        }
      } else {
        setUserAccount(null);
        setIsAdmin(false);
      }
      setAuthLoading(false);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [loadStorefrontSettingsOnce]);

  // Only admins can view the Admin page; redirect non-admins cleanly
  useEffect(() => {
    if (!authLoading && view === 'admin' && !isAdmin) {
      setView('home');
      pushAppUrl('/');
    }
  }, [authLoading, view, isAdmin]);

  const loadCatalog = useCallback(async () => {
    if (!hasHydratedProductsRef.current) {
      setCatalogLoading(true);
    }
    try {
      const items = isAdmin
        ? await fetchAllProductsAdmin()
        : await fetchPublicProducts();
      hasHydratedProductsRef.current = true;
      setCloudProducts(items);
      setHasCloudProducts(items.length > 0);
      setCatalogError(false);
    } catch (err) {
      // Keep whatever is already on the page
      console.error('Failed to fetch catalog:', err);
      setCatalogError(true);
    } finally {
      setCatalogLoading(false);
    }
  }, [isAdmin]);

  const loadNews = useCallback(async () => {
    if (!hasHydratedNewsRef.current) {
      setNewsLoading(true);
    }
    try {
      const items = isAdmin
        ? await fetchAllNewsAdmin()
        : await fetchPublicNews();
      hasHydratedNewsRef.current = true;
      setCloudNews(items);
      setHasCloudNews(items.length > 0);
      setNewsError(false);
    } catch (err) {
      // Keep whatever is already on the page
      console.error('Failed to fetch news:', err);
      setNewsError(true);
    } finally {
      setNewsLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!authLoading) {
      void loadCatalog();
      void loadNews();
    }
  }, [authLoading, loadCatalog, loadNews]);

  // Load the live settings, retrying a few times if the connection is unreliable
  useEffect(() => {
    let timer: number | undefined;
    let cancelled = false;
    const attemptLoad = (retriesLeft: number, delayMs: number) => {
      loadStorefrontSettingsOnce().catch(() => {
        if (cancelled || retriesLeft === 0) return;
        timer = window.setTimeout(
          () => attemptLoad(retriesLeft - 1, delayMs * 2),
          delayMs
        );
      });
    };
    attemptLoad(3, 2000);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [loadStorefrontSettingsOnce]);

  const activeStorefrontBooks = useMemo(() => {
    return cloudProducts.filter((b) => b.isActive);
  }, [cloudProducts]);

  const publicNewsPosts = useMemo(() => {
    return cloudNews.filter((post) => post.isPublished);
  }, [cloudNews]);

  // Failures only matter to visitors when there is nothing already loaded to show
  const catalogUnavailable = catalogError && !hasHydratedProductsRef.current;
  const newsUnavailable = newsError && !hasHydratedNewsRef.current;

  const groupedByCategory = useMemo(() => {
    const groups = new Map<string, { label: string; books: BookProduct[] }>();
    for (const book of activeStorefrontBooks) {
      const rawCat = (book.category || '').trim() || 'Uncategorized';
      const key = rawCat.toLowerCase();
      const existing = groups.get(key);
      if (existing) {
        existing.books.push(book);
      } else {
        groups.set(key, { label: rawCat, books: [book] });
      }
    }

    const entries: Array<[string, BookProduct[]]> = Array.from(groups.values()).map(
      (g) => [g.label, g.books]
    );

    const configuredOrder = storefrontSettings.homeCategoryOrder || [];
    if (configuredOrder.length === 0) {
      return entries;
    }

    const orderIndex = new Map<string, number>();
    configuredOrder.forEach((cat, idx) => {
      const normalized = cat.trim().toLowerCase();
      if (normalized && !orderIndex.has(normalized)) {
        orderIndex.set(normalized, idx);
      }
    });

    return entries.sort(([catA], [catB]) => {
      const idxA = orderIndex.get(catA.trim().toLowerCase());
      const idxB = orderIndex.get(catB.trim().toLowerCase());
      if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
      if (idxA !== undefined) return -1;
      if (idxB !== undefined) return 1;
      return 0;
    });
  }, [activeStorefrontBooks, storefrontSettings.homeCategoryOrder]);

  const homeNewsletterData = useMemo(() => {
    // Never render a default newsletter banner before Firestore settings confirm it is enabled
    if (!settingsLoaded || !storefrontSettings.homeNewsletterEnabled) return null;
    const targetId = storefrontSettings.homeNewsletterNewsId?.trim();
    const matchedPost = targetId
      ? publicNewsPosts.find((p) => p.id === targetId) ?? publicNewsPosts[0] ?? null
      : publicNewsPosts[0] ?? null;

    const eyebrow =
      storefrontSettings.homeNewsletterEyebrow.trim() || 'Press Dispatch';
    const title =
      storefrontSettings.homeNewsletterTitle.trim() || matchedPost?.title || '';
    const description =
      storefrontSettings.homeNewsletterDescription.trim() ||
      matchedPost?.summary?.trim() ||
      '';
    const ctaLabel =
      storefrontSettings.homeNewsletterCtaLabel.trim() || 'Read Dispatch';

    if (!title && !matchedPost) return null;

    return {
      eyebrow,
      title,
      description,
      ctaLabel,
      publishedDate: matchedPost?.publishedDate || '',
      postId: matchedPost?.id,
      position:
        storefrontSettings.homeNewsletterPosition === 'bottom' ? 'bottom' : 'top',
    };
  }, [settingsLoaded, storefrontSettings, publicNewsPosts]);

  const selectedBook = useMemo(() => {
    if (!selectedBookSlug) return null;
    return findBookBySlug(cloudProducts, selectedBookSlug);
  }, [selectedBookSlug, cloudProducts]);

  const relatedBooks = useMemo(() => {
    if (!selectedBook) return [];
    return activeStorefrontBooks.filter(
      (b) => b.category === selectedBook.category && b.id !== selectedBook.id
    );
  }, [selectedBook, activeStorefrontBooks]);

  const featuredShowcaseBooks: BookProduct[] = useMemo(() => {
    const configuredIds = storefrontSettings.carouselBookIds || [];
    if (configuredIds.length > 0) {
      const picked = configuredIds
        .map((id) => activeStorefrontBooks.find((b) => b.id === id))
        .filter((b): b is BookProduct => Boolean(b));
      if (picked.length > 0) {
        return picked;
      }
    }
    return activeStorefrontBooks;
  }, [activeStorefrontBooks, storefrontSettings.carouselBookIds]);

  const safeHomeShowcaseIndex =
    featuredShowcaseBooks.length > 0
      ? Math.min(homeShowcaseIndex, featuredShowcaseBooks.length - 1)
      : 0;
  const activeHomeHeroBook = featuredShowcaseBooks[safeHomeShowcaseIndex] ?? null;

  // Keep page SEO title, description, OpenGraph, Twitter, canonical, Book JSON-LD, and SPA analytics synchronized
  useEffect(() => {
    applyRouteSeo({
      view,
      selectedBook,
      selectedAuthorSlug,
      books: activeStorefrontBooks,
      catalogReady: !catalogLoading && !catalogUnavailable,
    });

    if (typeof window === 'undefined') return;
    const rawPath = window.location.pathname || '/';
    const normalizedPath = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : '/';

    if (lastTrackedPathRef.current === null) {
      lastTrackedPathRef.current = view === 'admin' ? '/admin' : normalizedPath;
      return;
    }

    if (view === 'admin' || normalizedPath === '/admin' || normalizedPath.startsWith('/admin/')) {
      lastTrackedPathRef.current = '/admin';
      return;
    }

    if (normalizedPath !== lastTrackedPathRef.current) {
      lastTrackedPathRef.current = normalizedPath;
      trackPageView({
        path: normalizedPath,
        title: document.title,
        view,
        book: selectedBook,
        authorSlug: selectedAuthorSlug,
      });
    }
  }, [
    view,
    selectedBook,
    selectedAuthorSlug,
    activeStorefrontBooks,
    catalogLoading,
    catalogUnavailable,
  ]);

  const handleNavigate = (nextView: AppView) => {
    if (nextView === 'admin' && !isAdmin) {
      const fallbackView: AppView = currentUser ? 'home' : 'account';
      setView(fallbackView);
      pushAppUrl(fallbackView === 'account' ? '/account' : '/');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (nextView === 'admin') {
      setAdminInitialTab('catalog');
    }

    const resolvedView: AppView =
      nextView === 'authors' || nextView === 'author' ? 'contact' : nextView;

    if (resolvedView === 'contact') {
      setSelectedAuthorSlug(null);
    }
    setFocusedNewsId(null);

    setView(resolvedView);
    if (resolvedView === 'home') pushAppUrl('/');
    else if (resolvedView === 'books') pushAppUrl('/books');
    else if (resolvedView === 'contact') pushAppUrl('/contact');
    else if (resolvedView === 'news') pushAppUrl('/news');
    else if (resolvedView === 'about') pushAppUrl('/about');
    else if (resolvedView === 'terms') pushAppUrl('/terms');
    else if (resolvedView === 'privacy') pushAppUrl('/privacy');
    else if (resolvedView === 'account') pushAppUrl('/account');
    else if (resolvedView === 'admin') pushAppUrl('/admin');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigatePath = (rawPath: string) => {
    const parsed = parseAppUrl(rawPath);
    if (parsed.view === 'admin' && !isAdmin) {
      handleNavigate('account');
      return;
    }
    setSelectedBookSlug(parsed.bookSlug);
    setSelectedAuthorSlug(parsed.authorSlug);
    setFocusedNewsId(parsed.focusedNewsId);
    setView(parsed.view);
    pushAppUrl(rawPath.startsWith('/') ? rawPath : `/${rawPath}`);
    if (!(parsed.view === 'news' && parsed.focusedNewsId)) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenNewsletterNews = (postId?: string) => {
    setFocusedNewsId(postId || null);
    setView('news');
    pushAppUrl(postId ? `/news#${encodeURIComponent(postId)}` : '/news');
    if (!postId) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleEditNewsInAdmin = () => {
    if (!isAdmin) return;
    setAdminInitialTab('news');
    setView('admin');
    pushAppUrl('/admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditTermsInAdmin = () => {
    if (!isAdmin) return;
    setAdminInitialTab('terms');
    setView('admin');
    pushAppUrl('/admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectBook = (
    book: BookProduct,
    scrollToDetails = false,
    sourceSurface?: string,
    event?: React.MouseEvent<HTMLElement>
  ) => {
    const slug = getBookSlug(book);
    const targetUrl = scrollToDetails ? `/books/${slug}#book-details` : `/books/${slug}`;
    const isModifiedClick = Boolean(
      event &&
        (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
    );

    if (isModifiedClick) {
      trackBookSelect({
        book,
        currentView: view,
        sourceSurface,
      });
      return;
    }

    if (event) {
      event.preventDefault();
    }

    if (typeof window !== 'undefined') {
      trackBookSelect({
        book,
        currentView: view,
        sourceSurface,
        onComplete: () => {
          window.location.assign(targetUrl);
        },
      });
      return;
    }

    setSelectedBookSlug(slug);
    setView('product');
    pushAppUrl(`/books/${slug}`);
  };

  const handleMeetAuthor = (book: BookProduct) => {
    const authorName = book.author?.trim() || 'h1 Editorial';
    const slug = slugifyAuthorName(authorName);
    setSelectedAuthorSlug(slug);
    setView('contact');
    pushAppUrl(getAuthorPath(slug));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectAuthorName = (authorName: string) => {
    const slug = slugifyAuthorName(authorName);
    setSelectedAuthorSlug(slug);
    setView('contact');
    pushAppUrl(getAuthorPath(slug));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignInGoogle = async (): Promise<User | null> => {
    if (signInPendingRef.current) {
      return signInPendingRef.current;
    }

    const runSignIn = (async () => {
      try {
        const result = await signInWithPopup(auth, googleProvider);
        return result.user;
      } catch (err: unknown) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : '';
        if (
          code === 'auth/cancelled-popup-request' ||
          code === 'auth/popup-closed-by-user'
        ) {
          return null;
        }
        throw err;
      } finally {
        signInPendingRef.current = null;
      }
    })();

    signInPendingRef.current = runSignIn;
    return runSignIn;
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setUserAccount(null);
    setIsAdmin(false);
    if (view === 'admin') {
      handleNavigate('home');
    }
  };

  const handleSeedCatalog = async () => {
    await seedStarterCatalogToFirestore(STARTER_CATALOG);
    await loadCatalog();
  };

  const handleSeedNews = async () => {
    await seedStarterNewsToFirestore(STARTER_NEWS);
    await loadNews();
  };

  const showTermsAcceptanceModal = Boolean(
    !authLoading &&
      !accountLookupFailed &&
      settingsLoaded &&
      currentUser &&
      currentUser.emailVerified &&
      !isAdmin &&
      storefrontSettings.termsRequiredForNewUsers &&
      (!userAccount?.termsAccepted ||
        (userAccount.termsAcceptedVersion ?? 0) < (storefrontSettings.termsVersion || 1))
  );

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#FAFAF8] text-[#161615]">
        <Navbar
          currentView={view}
          currentUser={currentUser}
          userAccount={userAccount}
          isAdmin={isAdmin}
          overlayHero={view === 'product' && Boolean(selectedBook)}
          onNavigate={handleNavigate}
        />

        {view === 'home' && (
          <main className="flex-1">
            {/* Home Carousel using the Book Hero Banner inside the classic 16:7 editorial frame */}
            {activeHomeHeroBook && (
              <div className="max-w-[1280px] mx-auto px-3.5 sm:px-8 pt-4 sm:pt-6 pb-2 sm:pb-4">
                <BookCoverHero
                  book={activeHomeHeroBook}
                  storefrontSettings={storefrontSettings}
                  showcaseBooks={featuredShowcaseBooks}
                  activeShowcaseIndex={safeHomeShowcaseIndex}
                  onSelectShowcaseIndex={setHomeShowcaseIndex}
                  primaryActionMode="open-book"
                  variant="carousel"
                  onExploreBook={(book, e) => handleSelectBook(book, false, 'hero_carousel', e)}
                  onMeetAuthor={handleMeetAuthor}
                  onMorePublications={() => handleNavigate('books')}
                />
              </div>
            )}

            {/* Customizable Press Newsletter Spotlight (Top Placement) */}
            {homeNewsletterData && homeNewsletterData.position === 'top' && (
              <section
                aria-label={homeNewsletterData.eyebrow}
                className="max-w-[1280px] mx-auto px-3.5 sm:px-8 pt-6 sm:pt-8"
              >
                <div className="bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl px-5 py-4 sm:px-7 sm:py-5 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#7A3222]">
                      <Newspaper className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                      <span>{homeNewsletterData.eyebrow}</span>
                      {homeNewsletterData.publishedDate && (
                        <>
                          <span className="text-[#8A8479]">·</span>
                          <time
                            dateTime={homeNewsletterData.publishedDate}
                            className="text-[#6B665D] tabular-nums"
                          >
                            {homeNewsletterData.publishedDate}
                          </time>
                        </>
                      )}
                    </div>

                    <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#161615] leading-snug">
                      {homeNewsletterData.title}
                    </h2>

                    {homeNewsletterData.description && (
                      <p className="text-xs sm:text-sm text-[#5A5751] leading-relaxed line-clamp-2 max-w-3xl">
                        {homeNewsletterData.description}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenNewsletterNews(homeNewsletterData.postId)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#7A3222] text-white rounded-lg transition-colors whitespace-nowrap shrink-0 self-start md:self-center cursor-pointer"
                  >
                    <span>{homeNewsletterData.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </section>
            )}

            {/* Category Carousels */}
            <div
              className={`max-w-[1280px] mx-auto px-3.5 sm:px-8 pt-4 sm:pt-6 ${
                homeNewsletterData && homeNewsletterData.position === 'bottom'
                  ? 'pb-6 sm:pb-8'
                  : 'pb-10 sm:pb-14'
              }`}
            >
              {catalogLoading ? (
                <div className="py-16 text-center text-sm text-[#6B665D]">
                  Loading h1 Publishing archive...
                </div>
              ) : catalogUnavailable ? (
                <div className="border-t border-[#E5E1D8] mt-4">
                  <LoadFailedNotice
                    message="Our catalog could not be loaded."
                    onRetry={() => void loadCatalog()}
                  />
                </div>
              ) : groupedByCategory.length === 0 ? (
                <div className="py-16 text-center space-y-2 border-t border-[#E5E1D8] mt-4">
                  <h2 className="font-serif text-2xl font-semibold text-[#161615]">
                    No publications released yet
                  </h2>
                  <p className="text-sm text-[#6B665D]">
                    Check back soon for upcoming h1 Publishing monographs.
                  </p>
                </div>
              ) : (
                groupedByCategory.map(([catName, catBooks]) => (
                  <CategoryCarousel
                    key={catName}
                    category={catName}
                    books={catBooks}
                    onSelectBook={(book, e) => handleSelectBook(book, false, 'category_carousel', e)}
                  />
                ))
              )}
            </div>

            {/* Customizable Press Newsletter Spotlight (Bottom Placement) */}
            {homeNewsletterData && homeNewsletterData.position === 'bottom' && (
              <section
                aria-label={homeNewsletterData.eyebrow}
                className="max-w-[1280px] mx-auto px-3.5 sm:px-8 pb-10 sm:pb-14"
              >
                <div className="bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl px-5 py-4 sm:px-7 sm:py-5 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#7A3222]">
                      <Newspaper className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                      <span>{homeNewsletterData.eyebrow}</span>
                      {homeNewsletterData.publishedDate && (
                        <>
                          <span className="text-[#8A8479]">·</span>
                          <time
                            dateTime={homeNewsletterData.publishedDate}
                            className="text-[#6B665D] tabular-nums"
                          >
                            {homeNewsletterData.publishedDate}
                          </time>
                        </>
                      )}
                    </div>

                    <h2 className="font-serif text-lg sm:text-xl font-semibold text-[#161615] leading-snug">
                      {homeNewsletterData.title}
                    </h2>

                    {homeNewsletterData.description && (
                      <p className="text-xs sm:text-sm text-[#5A5751] leading-relaxed line-clamp-2 max-w-3xl">
                        {homeNewsletterData.description}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenNewsletterNews(homeNewsletterData.postId)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#7A3222] text-white rounded-lg transition-colors whitespace-nowrap shrink-0 self-start md:self-center cursor-pointer"
                  >
                    <span>{homeNewsletterData.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </section>
            )}
          </main>
        )}

        {view === 'books' && catalogUnavailable && !catalogLoading && (
          <main className="flex-1">
            <LoadFailedNotice
              message="Our catalog could not be loaded."
              onRetry={() => void loadCatalog()}
            />
          </main>
        )}

        {view === 'books' && !(catalogUnavailable && !catalogLoading) && (
          <div className="flex-1">
            <BooksIndexPage
              books={activeStorefrontBooks}
              loading={catalogLoading}
              onSelectBook={(book, e) => handleSelectBook(book, false, 'books_index', e)}
            />
          </div>
        )}

        {(view === 'contact' || view === 'authors' || view === 'author') && (
          <div className="flex-1">
            <AuthorsPage
              books={activeStorefrontBooks}
              selectedAuthorSlug={selectedAuthorSlug}
              storefrontSettings={storefrontSettings}
              onSelectAuthor={handleSelectAuthorName}
              onBackToAuthors={() => handleNavigate('contact')}
              onSelectBook={(book, e) => handleSelectBook(book, false, 'author_profile', e)}
              onNavigate={handleNavigate}
            />
          </div>
        )}

        {view === 'news' && newsUnavailable && !newsLoading && (
          <main className="flex-1">
            <LoadFailedNotice
              message="Our news could not be loaded."
              onRetry={() => void loadNews()}
            />
          </main>
        )}

        {view === 'news' && !(newsUnavailable && !newsLoading) && (
          <div className="flex-1">
            <NewsPage
              posts={publicNewsPosts}
              loading={newsLoading}
              isAdmin={isAdmin}
              focusedPostId={focusedNewsId}
              onEditNewsInAdmin={handleEditNewsInAdmin}
              onNavigatePath={handleNavigatePath}
            />
          </div>
        )}

        {view === 'about' && (
          <div className="flex-1">
            <AboutPage
              storefrontSettings={storefrontSettings}
              onNavigate={handleNavigate}
            />
          </div>
        )}

        {view === 'terms' && (
          <div className="flex-1">
            <TermsPage
              storefrontSettings={storefrontSettings}
              isAdmin={isAdmin}
              onEditTermsInAdmin={handleEditTermsInAdmin}
              onNavigate={handleNavigate}
              onNavigatePath={handleNavigatePath}
            />
          </div>
        )}

        {view === 'privacy' && (
          <div className="flex-1">
            <PrivacyPage
              storefrontSettings={storefrontSettings}
              onNavigate={handleNavigate}
              onNavigatePath={handleNavigatePath}
            />
          </div>
        )}

        {view === 'product' && selectedBook && (
          <div className="flex-1">
            <ProductPage
              product={selectedBook}
              relatedBooks={relatedBooks}
              storefrontSettings={storefrontSettings}
              onMorePublications={() => handleNavigate('books')}
              onMeetAuthor={handleMeetAuthor}
              onSelectBook={(book, e) => handleSelectBook(book, false, 'related_books', e)}
              currentUser={currentUser}
              isAdmin={isAdmin}
              onSignInGoogle={handleSignInGoogle}
              onNavigatePath={handleNavigatePath}
            />
          </div>
        )}

        {view === 'product' && !selectedBook && (
          <main className="flex-1 max-w-[1280px] mx-auto px-4 sm:px-8 py-20 text-center space-y-4">
            {catalogLoading ? (
              <p className="text-sm text-[#6B665D]">Loading edition details...</p>
            ) : catalogUnavailable ? (
              <LoadFailedNotice
                message="This edition could not be loaded."
                onRetry={() => void loadCatalog()}
              />
            ) : (
              <div className="max-w-md mx-auto bg-white border border-[#E5E1D8] rounded-xl p-8 space-y-4">
                <h1 className="font-serif text-2xl font-semibold text-[#161615]">
                  Edition Not Found
                </h1>
                <p className="text-sm text-[#5A5751]">
                  This publication may have moved or is not currently listed in the active catalog.
                </p>
                <button
                  type="button"
                  onClick={() => handleNavigate('books')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors cursor-pointer"
                >
                  <span>Browse All Publications</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </main>
        )}

        {view === 'not-found' && (
          <main className="flex-1 max-w-[1280px] mx-auto px-4 sm:px-8 py-20 text-center">
            <div className="max-w-md mx-auto bg-white border border-[#E5E1D8] rounded-xl p-8 space-y-4">
              <h1 className="font-serif text-2xl font-semibold text-[#161615]">
                Page Not Found
              </h1>
              <p className="text-sm text-[#5A5751]">
                There is nothing at this address. It may have moved or been mistyped.
              </p>
              <button
                type="button"
                onClick={() => handleNavigate('home')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors cursor-pointer"
              >
                <span>Go to the Homepage</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </main>
        )}

        {view === 'account' && (
          <div className="flex-1">
            <AccountPage
              currentUser={currentUser}
              userAccount={userAccount}
              isAdmin={isAdmin}
              authLoading={authLoading}
              onSignInGoogle={handleSignInGoogle}
              onSignOut={handleSignOut}
              onAccountUpdated={(updated) => setUserAccount(updated)}
              onNavigate={(v) => handleNavigate(v)}
              products={cloudProducts}
              onNavigatePath={handleNavigatePath}
            />
          </div>
        )}

        {view === 'admin' && isAdmin && (
          <div className="flex-1">
            <AdminPortal
              currentUser={currentUser}
              isAdmin={isAdmin}
              authLoading={authLoading}
              products={cloudProducts}
              canSeedCatalog={!hasCloudProducts && !catalogLoading && !catalogError}
              newsPosts={cloudNews}
              canSeedNews={!hasCloudNews && !newsLoading && !newsError}
              storefrontSettings={storefrontSettings}
              settingsReady={settingsFresh}
              onReloadSettings={loadStorefrontSettingsOnce}
              initialTab={adminInitialTab}
              onSignInGoogle={handleSignInGoogle}
              onSignOut={handleSignOut}
              onRefreshCatalog={loadCatalog}
              onSeedCatalog={handleSeedCatalog}
              onRefreshNews={loadNews}
              onSeedNews={handleSeedNews}
              onSettingsUpdated={setStorefrontSettings}
            />
          </div>
        )}

        {/* Quiet Editorial Footer (Completely Customizable from Admin Portal) */}
        <footer id="contact" className="border-t border-[#E5E1D8] bg-[#F3F1EC] mt-auto">
          <div className="max-w-[1280px] mx-auto px-3.5 sm:px-8 py-7 sm:py-9 space-y-5">
            {(() => {
              const footerTitle = storefrontSettings.footerBrandTitle.trim();
              const footerTagline = storefrontSettings.footerTagline.trim();
              const showFooterNav =
                storefrontSettings.footerShowNav &&
                storefrontSettings.footerNavLinks.length > 0;
              const showColumns =
                storefrontSettings.footerShowColumns &&
                storefrontSettings.footerColumns.length > 0;
              const colCount = storefrontSettings.footerColumns.length;
              const colsGridClass =
                colCount === 1
                  ? 'grid-cols-1'
                  : colCount === 2
                  ? 'grid-cols-1 md:grid-cols-2'
                  : colCount >= 4
                  ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
                  : 'grid-cols-1 md:grid-cols-3';
              const showBottomRow =
                storefrontSettings.footerShowSocial ||
                Boolean(storefrontSettings.footerCopyright.trim());
              const copyrightYear = initialData?.ssrYear ?? new Date().getFullYear();
              const copyrightText = storefrontSettings.footerCopyright
                .replace(/\{year\}/gi, String(copyrightYear))
                .trim();

              return (
                <>
                  {/* Top Footer Brand & Navigation Row */}
                  {(footerTitle || footerTagline || showFooterNav) && (
                    <div
                      className={`flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                        showColumns || showBottomRow ? 'pb-5 border-b border-[#E5E1D8]' : ''
                      }`}
                    >
                      {(footerTitle || footerTagline) && (
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          {footerTitle && (
                            <button
                              type="button"
                              onClick={() => handleNavigate('home')}
                              className="font-serif text-lg font-semibold text-[#161615] hover:text-[#7A3222] transition-colors cursor-pointer"
                            >
                              {footerTitle}
                            </button>
                          )}
                          {footerTagline && (
                            <span className="text-xs text-[#6B665D]">{footerTagline}</span>
                          )}
                        </div>
                      )}

                      {showFooterNav && (
                        <nav
                          aria-label="Footer navigation"
                          className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#45423D]"
                        >
                          {storefrontSettings.footerNavLinks.map((link, idx) => {
                            const target = link.target.trim();
                            if (
                              target === 'home' ||
                              target === 'books' ||
                              target === 'news' ||
                              target === 'about' ||
                              target === 'contact' ||
                              target === 'terms'
                            ) {
                              return (
                                <button
                                  key={`${link.label}-${idx}`}
                                  type="button"
                                  onClick={() => handleNavigate(target)}
                                  className="hover:text-[#161615] transition-colors cursor-pointer"
                                >
                                  {link.label}
                                </button>
                              );
                            }
                            if (target === 'authors') {
                              return (
                                <button
                                  key={`${link.label}-${idx}`}
                                  type="button"
                                  onClick={() => {
                                    handleNavigate('contact');
                                    window.setTimeout(() => {
                                      const el = document.getElementById('authors');
                                      if (el) {
                                        el.scrollIntoView({
                                          behavior: 'smooth',
                                          block: 'start',
                                        });
                                      }
                                    }, 90);
                                  }}
                                  className="hover:text-[#161615] transition-colors cursor-pointer"
                                >
                                  {link.label}
                                </button>
                              );
                            }
                            const safeLink = sanitizeHrefTarget(target, {
                              allowInternalPaths: true,
                              allowMailto: true,
                            });
                            if (!safeLink) return null;
                            if (safeLink.isInternal) {
                              return (
                                <a
                                  key={`${link.label}-${idx}`}
                                  href={safeLink.href}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    handleNavigatePath(safeLink.href);
                                  }}
                                  className="hover:text-[#161615] transition-colors"
                                >
                                  {link.label}
                                </a>
                              );
                            }
                            const isExternal = /^https?:\/\//i.test(safeLink.href);
                            return (
                              <a
                                key={`${link.label}-${idx}`}
                                href={safeLink.href}
                                target={isExternal ? '_blank' : undefined}
                                rel={isExternal ? 'noopener noreferrer' : undefined}
                                className="hover:text-[#161615] transition-colors"
                              >
                                {link.label}
                              </a>
                            );
                          })}
                        </nav>
                      )}
                    </div>
                  )}

                  {/* Middle Customizable Footer Columns */}
                  {showColumns && (
                    <div
                      className={`grid ${colsGridClass} gap-4 ${
                        showBottomRow ? 'py-4 border-b border-[#E5E1D8]' : 'pt-1'
                      } text-xs leading-relaxed text-[#5A5751]`}
                    >
                      {storefrontSettings.footerColumns.map((col, idx) => (
                        <div key={`footer-col-${idx}`} className="space-y-1">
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

                  {/* Bottom Social Links, Email & Copyright */}
                  {showBottomRow && (
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                      {storefrontSettings.footerShowSocial ? (
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs text-[#5A5751]">
                          <SocialLinksRow settings={storefrontSettings} />
                          {(() => {
                            const safeEmail = sanitizeContactEmail(storefrontSettings.contactEmail);
                            if (!safeEmail) return null;
                            return (
                              <a
                                href={`mailto:${safeEmail}`}
                                aria-label="Email h1 Publishing"
                                className="inline-flex items-center gap-1.5 hover:text-[#161615] transition-colors"
                              >
                                <Mail className="w-4 h-4" strokeWidth={1.75} />
                                <span>{safeEmail}</span>
                              </a>
                            );
                          })()}
                        </div>
                      ) : (
                        <div />
                      )}

                      {copyrightText && (
                        <span className="text-xs text-[#8A8479]">{copyrightText}</span>
                      )}
                    </div>
                  )}
                </>
              );
            })()}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#8A8479]">
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigatePath('/privacy');
                }}
                className="hover:text-[#161615] transition-colors"
              >
                Privacy Policy
              </a>
            </div>
          </div>
        </footer>

        {currentUser && (
          <TermsAcceptanceModal
            open={showTermsAcceptanceModal}
            user={currentUser}
            userAccount={userAccount}
            storefrontSettings={storefrontSettings}
            onAccepted={(updated) => setUserAccount(updated)}
            onDeclineSignOut={handleSignOut}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
