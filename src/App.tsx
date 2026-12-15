import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { ArrowRight, Mail, Newspaper } from 'lucide-react';
import { AboutPage } from './components/AboutPage';
import { AccountPage } from './components/AccountPage';
import { AdminPortal } from './components/AdminPortal';
import { AuthorsPage } from './components/AuthorsPage';
import { BooksIndexPage } from './components/BooksIndexPage';
import { CategoryCarousel } from './components/CategoryCarousel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { NewsPage } from './components/NewsPage';
import { ProductPage } from './components/ProductPage';
import { PromoCarousel } from './components/PromoCarousel';
import { SocialLinksRow } from './components/SocialLinksRow';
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
  getBookSlug,
  NewsPost,
  PromoSlide,
  slugifyAuthorName,
  slugifyBookTitle,
  StorefrontSettings,
  UserAccount,
} from './types/store';
import { applyRouteSeo } from './utils/seo';

interface ParsedRoute {
  view: AppView;
  bookSlug: string | null;
  authorSlug: string | null;
}

function parsePathname(pathname: string): ParsedRoute {
  const trimmed = pathname.replace(/\/+$/, '') || '/';
  const clean = trimmed === '/index.html' ? '/' : trimmed;
  if (clean === '/books') {
    return { view: 'books', bookSlug: null, authorSlug: null };
  }
  if (clean.startsWith('/books/')) {
    const slug = decodeURIComponent(clean.slice('/books/'.length)).trim();
    if (slug) {
      return { view: 'product', bookSlug: slug, authorSlug: null };
    }
    return { view: 'books', bookSlug: null, authorSlug: null };
  }
  if (clean === '/contact' || clean === '/authors') {
    return { view: 'contact', bookSlug: null, authorSlug: null };
  }
  if (clean.startsWith('/contact/')) {
    const slug = decodeURIComponent(clean.slice('/contact/'.length)).trim();
    return { view: 'contact', bookSlug: null, authorSlug: slug || null };
  }
  if (clean.startsWith('/authors/')) {
    const slug = decodeURIComponent(clean.slice('/authors/'.length)).trim();
    return { view: 'contact', bookSlug: null, authorSlug: slug || null };
  }
  if (clean === '/news') {
    return { view: 'news', bookSlug: null, authorSlug: null };
  }
  if (clean === '/about') {
    return { view: 'about', bookSlug: null, authorSlug: null };
  }
  if (clean === '/account') {
    return { view: 'account', bookSlug: null, authorSlug: null };
  }
  if (clean === '/admin') {
    return { view: 'admin', bookSlug: null, authorSlug: null };
  }
  return { view: 'home', bookSlug: null, authorSlug: null };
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

export default function App() {
  const initialRoute = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parsePathname(window.location.pathname)
        : { view: 'home' as AppView, bookSlug: null, authorSlug: null },
    []
  );

  const [view, setView] = useState<AppView>(initialRoute.view);
  const [selectedBookSlug, setSelectedBookSlug] = useState<string | null>(
    initialRoute.bookSlug
  );
  const [selectedAuthorSlug, setSelectedAuthorSlug] = useState<string | null>(
    initialRoute.authorSlug
  );
  const [focusedNewsId, setFocusedNewsId] = useState<string | null>(() => {
    if (typeof window === 'undefined' || initialRoute.view !== 'news') return null;
    const raw = window.location.hash.replace(/^#/, '').trim();
    return raw ? decodeURIComponent(raw) : null;
  });

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const signInPendingRef = useRef<Promise<User | null> | null>(null);

  const [cloudProducts, setCloudProducts] = useState<BookProduct[]>([]);
  const [hasCloudProducts, setHasCloudProducts] = useState<boolean>(false);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(true);
  const [cloudNews, setCloudNews] = useState<NewsPost[]>([]);
  const [hasCloudNews, setHasCloudNews] = useState<boolean>(false);
  const [newsLoading, setNewsLoading] = useState<boolean>(true);
  const [adminInitialTab, setAdminInitialTab] = useState<
    'catalog' | 'carousel' | 'news' | 'users' | 'settings'
  >('catalog');
  const [storefrontSettings, setStorefrontSettings] = useState<StorefrontSettings>(
    DEFAULT_STOREFRONT_SETTINGS
  );

  // Sync URL back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parsePathname(window.location.pathname);
      setView(parsed.view);
      setSelectedBookSlug(parsed.bookSlug);
      setSelectedAuthorSlug(parsed.authorSlug);
      const rawHash = window.location.hash.replace(/^#/, '').trim();
      setFocusedNewsId(
        parsed.view === 'news' && rawHash ? decodeURIComponent(rawHash) : null
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Auth listener: extract and save Google full name & email to /users/{uid}, and verify separate admin role
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        try {
          const [syncedAccount, adminFlag] = await Promise.all([
            syncUserAccountFromGoogle(user),
            checkIsAdmin(user.uid, user.email, user.emailVerified),
          ]);
          setUserAccount(syncedAccount);
          setIsAdmin(adminFlag);
        } catch {
          setUserAccount(null);
          setIsAdmin(false);
        }
      } else {
        setUserAccount(null);
        setIsAdmin(false);
      }
      setAuthLoading(false);
    });
    return unsub;
  }, []);

  // Only admins can view the Admin page; redirect non-admins cleanly
  useEffect(() => {
    if (!authLoading && view === 'admin' && !isAdmin) {
      setView('home');
      pushAppUrl('/');
    }
  }, [authLoading, view, isAdmin]);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const items = isAdmin
        ? await fetchAllProductsAdmin()
        : await fetchPublicProducts();
      if (items.length > 0) {
        setCloudProducts(items);
        setHasCloudProducts(true);
      } else {
        setCloudProducts([]);
        setHasCloudProducts(false);
      }
    } catch (err) {
      console.error('Failed to fetch catalog:', err);
      setCloudProducts([]);
      setHasCloudProducts(false);
    } finally {
      setCatalogLoading(false);
    }
  }, [isAdmin]);

  const loadNews = useCallback(async () => {
    setNewsLoading(true);
    try {
      const items = isAdmin
        ? await fetchAllNewsAdmin()
        : await fetchPublicNews();
      if (items.length > 0) {
        setCloudNews(items);
        setHasCloudNews(true);
      } else {
        setCloudNews([]);
        setHasCloudNews(false);
      }
    } catch (err) {
      console.error('Failed to fetch news:', err);
      setCloudNews([]);
      setHasCloudNews(false);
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

  useEffect(() => {
    void fetchStorefrontSettings().then(setStorefrontSettings);
  }, []);

  const effectiveCatalog = useMemo(() => {
    return hasCloudProducts ? cloudProducts : STARTER_CATALOG;
  }, [hasCloudProducts, cloudProducts]);

  const activeStorefrontBooks = useMemo(() => {
    return effectiveCatalog.filter((b) => b.isActive);
  }, [effectiveCatalog]);

  const effectiveNews = useMemo(() => {
    return hasCloudNews ? cloudNews : STARTER_NEWS;
  }, [hasCloudNews, cloudNews]);

  const publicNewsPosts = useMemo(() => {
    return effectiveNews.filter((post) => post.isPublished);
  }, [effectiveNews]);

  const groupedByCategory = useMemo(() => {
    const groups = new Map<string, BookProduct[]>();
    for (const book of activeStorefrontBooks) {
      const existing = groups.get(book.category) ?? [];
      existing.push(book);
      groups.set(book.category, existing);
    }
    const entries = Array.from(groups.entries());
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
    if (!storefrontSettings.homeNewsletterEnabled) return null;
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
  }, [storefrontSettings, publicNewsPosts]);

  const selectedBook = useMemo(() => {
    if (!selectedBookSlug) return null;
    const target = selectedBookSlug.toLowerCase();
    return (
      effectiveCatalog.find(
        (b) =>
          getBookSlug(b).toLowerCase() === target ||
          slugifyBookTitle(b.title) === target ||
          b.id.toLowerCase() === target
      ) ??
      activeStorefrontBooks[0] ??
      null
    );
  }, [selectedBookSlug, effectiveCatalog, activeStorefrontBooks]);

  const relatedBooks = useMemo(() => {
    if (!selectedBook) return [];
    return activeStorefrontBooks.filter(
      (b) => b.category === selectedBook.category && b.id !== selectedBook.id
    );
  }, [selectedBook, activeStorefrontBooks]);

  const carouselSlides: PromoSlide[] = useMemo(() => {
    const configuredIds = storefrontSettings.carouselBookIds || [];
    let selectedBooks = activeStorefrontBooks;
    if (configuredIds.length > 0) {
      const picked = configuredIds
        .map((id) => activeStorefrontBooks.find((b) => b.id === id))
        .filter((b): b is BookProduct => Boolean(b));
      if (picked.length > 0) {
        selectedBooks = picked;
      }
    }

    return selectedBooks.map((book) => ({
      id: book.id,
      eyebrow: `${book.category} · ${book.publicationYear || 2026}`,
      headline: book.title,
      subtitle: '',
      ctaLabel: 'Explore the Edition',
      targetProductId: book.id,
      image: book.images[0] || '',
    }));
  }, [activeStorefrontBooks, storefrontSettings.carouselBookIds]);

  // Keep page SEO title, description, OpenGraph, Twitter, canonical, and Book JSON-LD synchronized
  useEffect(() => {
    applyRouteSeo({
      view,
      selectedBook,
      selectedAuthorSlug,
      books: activeStorefrontBooks,
    });
  }, [view, selectedBook, selectedAuthorSlug, activeStorefrontBooks]);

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
    else if (resolvedView === 'account') pushAppUrl('/account');
    else if (resolvedView === 'admin') pushAppUrl('/admin');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigatePath = (rawPath: string) => {
    const [pathOnly, hashOnly] = rawPath.split('#');
    const parsed = parsePathname(pathOnly);
    if (parsed.view === 'admin' && !isAdmin) {
      handleNavigate('account');
      return;
    }
    setSelectedBookSlug(parsed.bookSlug);
    setSelectedAuthorSlug(parsed.authorSlug);
    setFocusedNewsId(
      parsed.view === 'news' && hashOnly ? decodeURIComponent(hashOnly) : null
    );
    setView(parsed.view);
    pushAppUrl(rawPath.startsWith('/') ? rawPath : `/${rawPath}`);
    if (!(parsed.view === 'news' && hashOnly)) {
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

  const handleSelectBook = (book: BookProduct, scrollToDetails = false) => {
    const slug = getBookSlug(book);
    setSelectedBookSlug(slug);
    setView('product');
    pushAppUrl(`/books/${slug}`);
    if (scrollToDetails) {
      window.setTimeout(() => {
        const el = document.getElementById('book-details');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 120);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleMeetAuthor = (book: BookProduct) => {
    const authorName = book.author?.trim() || 'h1 Editorial';
    const slug = slugifyAuthorName(authorName);
    setSelectedAuthorSlug(slug);
    setView('contact');
    pushAppUrl(`/contact/${slug}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectAuthorName = (authorName: string) => {
    const slug = slugifyAuthorName(authorName);
    setSelectedAuthorSlug(slug);
    setView('contact');
    pushAppUrl(`/contact/${slug}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePromoAction = (slide: PromoSlide) => {
    if (slide.targetProductId) {
      const target = activeStorefrontBooks.find((b) => b.id === slide.targetProductId);
      if (target) {
        handleSelectBook(target);
        return;
      }
    }
    handleNavigate('books');
  };

  const handleSignInGoogle = async (): Promise<User | null> => {
    if (signInPendingRef.current) {
      return signInPendingRef.current;
    }

    const runSignIn = (async () => {
      try {
        const result = await signInWithPopup(auth, googleProvider);
        if (result.user) {
          try {
            const synced = await syncUserAccountFromGoogle(result.user);
            setUserAccount(synced);
          } catch {
            // Fallback handled in onAuthStateChanged
          }
        }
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
            {/* Hero Book Carousel (Admin-curated or current active books) */}
            {carouselSlides.length > 0 && (
              <PromoCarousel
                slides={carouselSlides}
                onSelectSlideAction={handlePromoAction}
              />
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
                    onSelectBook={(book) => handleSelectBook(book)}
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

        {view === 'books' && (
          <div className="flex-1">
            <BooksIndexPage
              books={activeStorefrontBooks}
              loading={catalogLoading}
              onSelectBook={(book) => handleSelectBook(book)}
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
              onSelectBook={(book) => handleSelectBook(book)}
              onNavigate={handleNavigate}
            />
          </div>
        )}

        {view === 'news' && (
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

        {view === 'product' && selectedBook && (
          <div className="flex-1">
            <ProductPage
              product={selectedBook}
              relatedBooks={relatedBooks}
              storefrontSettings={storefrontSettings}
              onMorePublications={() => handleNavigate('books')}
              onMeetAuthor={handleMeetAuthor}
              onSelectBook={(book) => handleSelectBook(book)}
            />
          </div>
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
            />
          </div>
        )}

        {view === 'admin' && isAdmin && (
          <div className="flex-1">
            <AdminPortal
              currentUser={currentUser}
              isAdmin={isAdmin}
              authLoading={authLoading}
              products={effectiveCatalog}
              hasCloudProducts={hasCloudProducts}
              newsPosts={effectiveNews}
              hasCloudNews={hasCloudNews}
              storefrontSettings={storefrontSettings}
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

        {/* Quiet Editorial Footer with Brief Pre-Merger Header Navigation & Editable Social Links */}
        <footer id="contact" className="border-t border-[#E5E1D8] bg-[#F3F1EC] mt-auto">
          <div className="max-w-[1280px] mx-auto px-3.5 sm:px-8 py-7 sm:py-9 space-y-5">
            {/* Brief Pre-Merger Header Info Row */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#E5E1D8]">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <button
                  type="button"
                  onClick={() => handleNavigate('home')}
                  className="font-serif text-lg font-semibold text-[#161615] hover:text-[#7A3222] transition-colors cursor-pointer"
                >
                  h1 Publishing
                </button>
                <span className="text-xs text-[#6B665D]">
                  Independent literary &amp; monograph publishing house
                </span>
              </div>

              <nav
                aria-label="Footer navigation"
                className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#45423D]"
              >
                <button
                  type="button"
                  onClick={() => handleNavigate('home')}
                  className="hover:text-[#161615] transition-colors cursor-pointer"
                >
                  Home
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('books')}
                  className="hover:text-[#161615] transition-colors cursor-pointer"
                >
                  Books
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleNavigate('contact');
                    window.setTimeout(() => {
                      const el = document.getElementById('authors');
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 90);
                  }}
                  className="hover:text-[#161615] transition-colors cursor-pointer"
                >
                  Authors
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('news')}
                  className="hover:text-[#161615] transition-colors cursor-pointer"
                >
                  News
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('about')}
                  className="hover:text-[#161615] transition-colors cursor-pointer"
                >
                  About Us
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('contact')}
                  className="hover:text-[#161615] transition-colors cursor-pointer"
                >
                  Contact
                </button>
              </nav>
            </div>

            {/* Editorial Press Tidbits */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 py-4 border-b border-[#E5E1D8] text-xs leading-relaxed text-[#5A5751]">
              <div className="space-y-1">
                <p className="font-semibold uppercase tracking-[0.12em] text-[#736E65] text-[10px]">
                  Bookmaking &amp; Paper
                </p>
                <p>
                  Smyth-sewn linen bindings on uncoated 120gsm Munken archival cotton stock built to lay flat.
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold uppercase tracking-[0.12em] text-[#736E65] text-[10px]">
                  Editorial Desks
                </p>
                <p>
                  London · Zurich · Tokyo — Quarterly monographs, botanical field notes, and quiet letters.
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold uppercase tracking-[0.12em] text-[#736E65] text-[10px]">
                  Colophon &amp; Archive
                </p>
                <p>
                  Typeset in Fraunces &amp; Plus Jakarta Sans with verifiable ISBN-13 library records on every edition.
                </p>
              </div>
            </div>

            {/* Social Links, Email & Copyright */}
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs text-[#5A5751]">
                <SocialLinksRow settings={storefrontSettings} />
                {storefrontSettings.contactEmail.trim() && (
                  <a
                    href={`mailto:${storefrontSettings.contactEmail.trim()}`}
                    aria-label="Email h1 Publishing"
                    className="inline-flex items-center gap-1.5 hover:text-[#161615] transition-colors"
                  >
                    <Mail className="w-4 h-4" strokeWidth={1.75} />
                    <span>{storefrontSettings.contactEmail.trim()}</span>
                  </a>
                )}
              </div>

              <span className="text-xs text-[#8A8479]">
                © {new Date().getFullYear()} h1 Publishing. All rights reserved.
              </span>
            </div>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}
