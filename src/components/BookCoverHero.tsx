import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { BookProduct, getBookSlug, HeroScrimOption, StorefrontSettings } from '../types/store';
import { resolveBookBuyLinks } from '../utils/buyingLinks';
import {
  CoverHeroPalette,
  extractPaletteFromImageElement,
  getBookCoverPalette,
} from '../utils/coverTheme';
import { sanitizeImageUrl } from '../utils/urlSanitizer';
import { InlineMarkdown, MarkdownRenderer } from './MarkdownRenderer';

interface BookCoverHeroProps {
  book: BookProduct;
  storefrontSettings?: StorefrontSettings;
  showcaseBooks?: BookProduct[];
  activeShowcaseIndex?: number;
  onSelectShowcaseIndex?: (idx: number) => void;
  primaryActionMode?: 'default' | 'open-book';
  variant?: 'full' | 'carousel';
  onExploreBook: (book: BookProduct, event?: React.MouseEvent<HTMLElement>) => void;
  onMeetAuthor: (book: BookProduct) => void;
  onMorePublications?: () => void;
}

function parsePlateColor(uri: string): string {
  if (!uri.startsWith('plate://')) return '#1E2421';
  const parts = uri.replace('plate://', '').split('/');
  const rawHex = (parts[3] || '1E2421').replace(/[^0-9a-fA-F]/g, '');
  return `#${rawHex.length === 6 ? rawHex : '1E2421'}`;
}

export const BookCoverHero: React.FC<BookCoverHeroProps> = ({
  book,
  storefrontSettings,
  showcaseBooks,
  activeShowcaseIndex = 0,
  onSelectShowcaseIndex,
  primaryActionMode = 'default',
  variant = 'full',
  onExploreBook,
  onMeetAuthor,
  onMorePublications,
}) => {
  const isCarouselCard = variant === 'carousel';
  const [parallaxOffset, setParallaxOffset] = useState(0);
  const [dynamicPalette, setDynamicPalette] = useState<CoverHeroPalette | null>(null);
  const [bgError, setBgError] = useState(false);
  const [pageImgError, setPageImgError] = useState(false);
  const [coverImgError, setCoverImgError] = useState(false);
  const [editionModalOpen, setEditionModalOpen] = useState(false);
  const [buyModalOpen, setBuyModalOpen] = useState(false);
  const [isShowcasePaused, setIsShowcasePaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const heroBgSrc = sanitizeImageUrl(book.heroBackgroundImage?.trim() || book.images[0] || '');
  const rawHeroPageSrc = sanitizeImageUrl(book.heroPageImage?.trim() || '');
  const rawHeroCoverSrc = sanitizeImageUrl(book.heroCoverImage?.trim() || '');
  const heroPageSrc =
    !isCarouselCard && !pageImgError && !rawHeroPageSrc.startsWith('plate://')
      ? rawHeroPageSrc
      : '';
  const heroCoverSrc =
    !coverImgError && !rawHeroCoverSrc.startsWith('plate://') ? rawHeroCoverSrc : '';
  const hasForegroundShowcase = Boolean(heroPageSrc || heroCoverSrc);
  const isPlateCover = !heroBgSrc || heroBgSrc.startsWith('plate://') || bgError;
  const fallbackPalette = useMemo(() => getBookCoverPalette(book), [book]);
  const palette = dynamicPalette ?? fallbackPalette;

  useEffect(() => {
    setDynamicPalette(null);
    setBgError(false);
    setPageImgError(false);
    setCoverImgError(false);
    setEditionModalOpen(false);
    setBuyModalOpen(false);
  }, [book.id, heroBgSrc, book.heroPageImage, book.heroCoverImage]);

  useEffect(() => {
    if (!editionModalOpen && !buyModalOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditionModalOpen(false);
        setBuyModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [editionModalOpen, buyModalOpen]);

  // Subtle background scroll parallax for full-bleed hero (compositor transform only, respects reduced motion)
  useEffect(() => {
    if (typeof window === 'undefined' || isCarouselCard) {
      setParallaxOffset(0);
      return;
    }
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    const handleScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        const clamped = Math.min(window.scrollY, window.innerHeight);
        setParallaxOffset(clamped * 0.16);
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [isCarouselCard]);

  const totalShowcase = showcaseBooks?.length ?? 0;
  const hasMultipleShowcase = Boolean(
    showcaseBooks && totalShowcase > 1 && onSelectShowcaseIndex
  );

  const goPrev = () => {
    if (!hasMultipleShowcase || !onSelectShowcaseIndex) return;
    onSelectShowcaseIndex((activeShowcaseIndex - 1 + totalShowcase) % totalShowcase);
  };

  const goNext = () => {
    if (!hasMultipleShowcase || !onSelectShowcaseIndex) return;
    onSelectShowcaseIndex((activeShowcaseIndex + 1) % totalShowcase);
  };

  useEffect(() => {
    if (
      !hasMultipleShowcase ||
      !onSelectShowcaseIndex ||
      isShowcasePaused ||
      editionModalOpen ||
      buyModalOpen
    ) {
      return;
    }
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      onSelectShowcaseIndex((activeShowcaseIndex + 1) % totalShowcase);
    }, 7000);

    return () => window.clearInterval(timer);
  }, [
    hasMultipleShowcase,
    onSelectShowcaseIndex,
    isShowcasePaused,
    editionModalOpen,
    buyModalOpen,
    activeShowcaseIndex,
    totalShowcase,
  ]);

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (!hasMultipleShowcase || e.touches.length !== 1) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    if (!hasMultipleShowcase || touchStartX.current === null || touchStartY.current === null) {
      return;
    }
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
    const dx = endX - touchStartX.current;
    const dy = endY - touchStartY.current;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  const pubYear = book.publicationYear || 2026;
  const publisherName = book.publisher?.trim() || 'h1 Publishing';
  const authorName = book.author?.trim() || 'h1 Publishing Editorial';
  const plateBgColor = parsePlateColor(heroBgSrc);

  // Resolved Hero & Modal Customization Settings
  const heroStyle = storefrontSettings?.heroStyle === 'modal' ? 'modal' : 'editorial';
  const resolvedScrim: HeroScrimOption =
    book.heroScrim && book.heroScrim !== 'default'
      ? book.heroScrim
      : storefrontSettings?.heroScrim || 'balanced';
  const heroExploreLabel = storefrontSettings?.heroExploreLabel?.trim() || 'Explore the Book';
  const heroExploreAction =
    storefrontSettings?.heroExploreAction === 'modal' ? 'modal' : 'scroll';
  const heroShowAuthorBtn = storefrontSettings?.heroShowAuthorBtn !== false;
  const heroAuthorBtnLabel = storefrontSettings?.heroAuthorBtnLabel?.trim() || 'Meet the Author';
  const heroShowMoreBtn = storefrontSettings?.heroShowMoreBtn !== false;
  const rawMoreLabel = storefrontSettings?.heroMoreBtnLabel?.trim() || '';
  const heroBuyBtnLabel =
    !rawMoreLabel || rawMoreLabel === 'More Publications' ? 'Buy Book' : rawMoreLabel;
  const heroShowMeta = storefrontSettings?.heroShowMeta !== false;
  const heroShowDescription = storefrontSettings?.heroShowDescription !== false;
  const customEyebrow = book.heroEyebrow?.trim();
  const heroTagline = book.heroTagline?.trim() || '';
  const displayHeroText = book.heroSubtitle?.trim() || '';
  const buyLinks = useMemo(
    () => resolveBookBuyLinks(book, storefrontSettings),
    [book, storefrontSettings]
  );

  const scrimBottomGradient = hasForegroundShowcase
    ? resolvedScrim === 'light'
      ? 'linear-gradient(to top, rgba(14,12,10,0.28) 0%, transparent 38%)'
      : resolvedScrim === 'deep'
      ? 'linear-gradient(to top, rgba(10,10,9,0.68) 0%, rgba(10,10,9,0.28) 38%, rgba(10,10,9,0.14) 100%)'
      : 'linear-gradient(to top, rgba(14,12,10,0.42) 0%, rgba(14,12,10,0.08) 28%, transparent 55%)'
    : resolvedScrim === 'light'
    ? `linear-gradient(to top, ${palette.scrimTint} 4%, rgba(15,14,13,0.28) 42%, rgba(15,14,13,0.06) 100%)`
    : resolvedScrim === 'deep'
    ? `linear-gradient(to top, rgba(10,10,9,0.92) 12%, ${palette.scrimTint} 56%, rgba(10,10,9,0.34) 100%)`
    : `linear-gradient(to top, ${palette.scrimTint} 8%, rgba(15,14,13,0.48) 46%, rgba(15,14,13,0.12) 100%)`;

  const scrimSideGradient = hasForegroundShowcase
    ? resolvedScrim === 'light'
      ? 'linear-gradient(to right, rgba(14,12,10,0.48) 0%, rgba(14,12,10,0.20) 38%, transparent 65%)'
      : resolvedScrim === 'deep'
      ? 'linear-gradient(to right, rgba(12,11,10,0.86) 0%, rgba(12,11,10,0.50) 44%, transparent 72%)'
      : 'linear-gradient(to right, rgba(14,12,10,0.72) 0%, rgba(14,12,10,0.36) 40%, transparent 68%)'
    : resolvedScrim === 'light'
    ? 'linear-gradient(to right, rgba(14,13,12,0.45) 0%, rgba(14,13,12,0.18) 44%, transparent 78%)'
    : resolvedScrim === 'deep'
    ? 'linear-gradient(to right, rgba(12,11,10,0.86) 0%, rgba(12,11,10,0.48) 54%, transparent 88%)'
    : 'linear-gradient(to right, rgba(14,13,12,0.72) 0%, rgba(14,13,12,0.34) 48%, transparent 82%)';

  const handlePrimaryExplore = () => {
    if (primaryActionMode === 'open-book') {
      onExploreBook(book);
      return;
    }
    if (heroExploreAction === 'modal') {
      setEditionModalOpen(true);
    } else {
      onExploreBook(book);
    }
  };

  const handleHeroKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!hasMultipleShowcase) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    }
  };

  return (
    <section
      aria-label={`${book.title} — Featured Book Hero`}
      onMouseEnter={() => setIsShowcasePaused(true)}
      onMouseLeave={() => setIsShowcasePaused(false)}
      onKeyDown={handleHeroKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`relative w-full ${
        isCarouselCard
          ? 'min-h-[420px] sm:min-h-0 sm:aspect-[16/8] lg:aspect-[16/7] rounded-xl'
          : 'min-h-[100svh]'
      } flex flex-col ${
        heroStyle === 'modal' ? 'justify-center' : 'justify-end'
      } overflow-hidden bg-[#121211] text-[#FAF8F4] select-none touch-pan-y`}
    >
      {/* Full-Bleed Edge-to-Edge Hero Background with Subtle Parallax */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none overflow-hidden"
        style={
          isCarouselCard
            ? undefined
            : {
                transform: `translate3d(0, ${parallaxOffset.toFixed(1)}px, 0) scale(1.06)`,
                willChange: 'transform',
              }
        }
      >
        {!isPlateCover ? (
          <img
            key={heroBgSrc}
            src={heroBgSrc}
            alt={`${book.title} hero background`}
            referrerPolicy="no-referrer"
            onError={() => setBgError(true)}
            onLoad={(e) => {
              const extracted = extractPaletteFromImageElement(e.currentTarget);
              if (extracted) {
                setDynamicPalette(extracted);
              }
            }}
            className="w-full h-full object-cover object-center transition-opacity duration-700"
          />
        ) : (
          /* Full-bleed linen/archival textured canvas for books using plate artwork */
          <div
            className="w-full h-full relative"
            style={{
              backgroundColor: plateBgColor,
              backgroundImage:
                'radial-gradient(circle at 72% 34%, rgba(255,255,255,0.12) 0%, transparent 52%), repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 4px)',
            }}
          >
            <svg
              viewBox="0 0 1200 800"
              preserveAspectRatio="xMidYMid slice"
              className="w-full h-full opacity-20 text-[#FAF8F4]"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.8"
            >
              <line x1="120" y1="0" x2="120" y2="800" />
              <line x1="820" y1="0" x2="820" y2="800" />
              <line x1="0" y1="220" x2="1200" y2="220" />
              <circle cx="820" cy="360" r="210" />
              <circle cx="820" cy="360" r="130" />
            </svg>
          </div>
        )}
      </div>

      {/* Subtle Ambient Vignette when single-image mode */}
      {!hasForegroundShowcase && (
        <div
          aria-hidden="true"
          className="hero-ambient-drift absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(ellipse at 78% 28%, transparent 25%, ${palette.scrimTint} 95%)`,
          }}
        />
      )}

      {/* Top Scrim for Transparent Navbar Legibility (Full-Screen Mode) */}
      {!isCarouselCard && (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/60 via-black/25 to-transparent pointer-events-none"
        />
      )}

      {/* Bottom & Left Contrast Scrims for Editorial Typography */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{ background: scrimBottomGradient }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none hidden lg:block"
        style={{ background: scrimSideGradient }}
      />

      {/* Hero Composition (3-Element Layered Stage OR Editorial Bottom Overlay) */}
      <div
        className={`relative z-10 w-full ${
          isCarouselCard
            ? 'h-full flex flex-col justify-end px-5 py-6 sm:px-9 sm:py-8 lg:px-12 lg:py-10'
            : `max-w-[1400px] mx-auto px-4 sm:px-8 pt-24 sm:pt-28 ${
                hasForegroundShowcase
                  ? 'pb-6 sm:pb-10 lg:pb-12'
                  : heroStyle === 'modal'
                  ? 'pb-12 sm:pb-16'
                  : 'pb-10 sm:pb-14 lg:pb-16'
              }`
        }`}
      >
        <div
          className={
            hasForegroundShowcase
              ? `grid grid-cols-1 lg:grid-cols-12 items-end ${
                  isCarouselCard ? 'gap-5 lg:gap-6' : 'gap-8 lg:gap-5'
                }`
              : `flex flex-col lg:flex-row ${
                  heroStyle === 'modal' ? 'lg:items-center' : 'lg:items-end'
                } justify-between ${isCarouselCard ? 'gap-5 lg:gap-8' : 'gap-8 lg:gap-12'}`
          }
        >
          {/* Left Typographic Composition */}
          <div
            key={book.id}
            className={`${
              hasForegroundShowcase
                ? isCarouselCard
                  ? 'lg:col-span-6'
                  : 'lg:col-span-5 lg:pb-4'
                : 'max-w-3xl'
            } ${isCarouselCard ? 'space-y-3 sm:space-y-3.5' : 'space-y-5 sm:space-y-6'} select-text ${
              heroStyle === 'modal'
                ? isCarouselCard
                  ? 'p-4 sm:p-6 rounded-xl border border-white/20 bg-black/45 backdrop-blur-xl shadow-2xl'
                  : 'p-6 sm:p-8 lg:p-9 rounded-2xl border border-white/20 bg-black/45 backdrop-blur-xl shadow-2xl'
                : ''
            }`}
          >
            {/* Optional Per-Book Eyebrow + Metadata Line */}
            {(customEyebrow || heroShowMeta) && (
              <div className="hero-fade-in space-y-1">
                {customEyebrow && (
                  <p className="text-[11px] sm:text-xs uppercase tracking-[0.2em] text-white/85 font-semibold truncate">
                    {customEyebrow}
                  </p>
                )}
                {heroShowMeta && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs tracking-[0.14em] uppercase text-[#E5DFD3]/90 font-medium">
                    <span>{book.category}</span>
                    <span aria-hidden="true" className="opacity-50">
                      ·
                    </span>
                    <span className="tabular-nums">{pubYear}</span>
                    <span aria-hidden="true" className="opacity-50">
                      ·
                    </span>
                    <span>{publisherName}</span>
                  </div>
                )}
              </div>
            )}

            {/* Book Title, Author & Tagline */}
            <div className={`hero-fade-in-delay-1 ${isCarouselCard ? 'space-y-1.5 sm:space-y-2' : 'space-y-2.5 sm:space-y-3'}`}>
              <h1
                className={`font-serif font-semibold text-[#FAF8F4] tracking-tight drop-shadow-[0_2px_18px_rgba(0,0,0,0.45)] ${
                  isCarouselCard
                    ? 'text-2xl sm:text-4xl lg:text-[2.75rem] leading-[1.08] line-clamp-2'
                    : 'text-4xl sm:text-5xl md:text-6xl lg:text-[4.25rem] leading-[1.04]'
                }`}
              >
                {book.title}
              </h1>
              <p
                className={`font-serif italic text-[#EAE4D8]/95 ${
                  isCarouselCard ? 'text-base sm:text-lg' : 'text-lg sm:text-2xl'
                }`}
              >
                by {authorName}
              </p>
              {heroTagline && (
                <p
                  className={`font-medium text-[#FAF8F4]/95 tracking-tight leading-snug max-w-2xl ${
                    isCarouselCard ? 'text-sm sm:text-base line-clamp-1' : 'text-base sm:text-xl pt-0.5'
                  }`}
                >
                  {heroTagline}
                </p>
              )}
            </div>

            {/* Short Compelling Description */}
            {heroShowDescription && displayHeroText && (
              <p
                className={`hero-fade-in-delay-2 text-[#EAE5DB]/92 leading-relaxed max-w-2xl ${
                  isCarouselCard
                    ? 'text-xs sm:text-sm line-clamp-2'
                    : 'text-sm sm:text-base lg:text-lg line-clamp-3 sm:line-clamp-4'
                }`}
              >
                <InlineMarkdown text={displayHeroText} tone="dark" />
              </p>
            )}

            {/* Cover-Harmonized Translucent Glass Action Buttons */}
            <div
              className={`hero-fade-in-delay-3 ${
                isCarouselCard ? 'pt-1 flex flex-wrap items-center gap-2.5' : 'pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3'
              }`}
            >
              {primaryActionMode === 'open-book' ? (
                <a
                  href={`/books/${getBookSlug(book)}`}
                  onClick={(e) => onExploreBook(book, e)}
                  style={{
                    backgroundColor: palette.accentFill,
                    color: palette.accentText,
                    borderColor: palette.accentBorder,
                  }}
                  className={`group ${
                    isCarouselCard ? 'min-h-[42px] px-4 py-2 text-xs sm:text-sm' : 'min-h-[48px] px-6 py-3 text-sm'
                  } rounded-lg border backdrop-blur-md font-semibold inline-flex items-center justify-center sm:justify-start gap-2 shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`}
                >
                  <span>{heroExploreLabel}</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={handlePrimaryExplore}
                  style={{
                    backgroundColor: palette.accentFill,
                    color: palette.accentText,
                    borderColor: palette.accentBorder,
                  }}
                  className={`group ${
                    isCarouselCard ? 'min-h-[42px] px-4 py-2 text-xs sm:text-sm' : 'min-h-[48px] px-6 py-3 text-sm'
                  } rounded-lg border backdrop-blur-md font-semibold inline-flex items-center justify-center sm:justify-start gap-2 shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`}
                >
                  <span>{heroExploreLabel}</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
              )}

              {heroShowAuthorBtn && (
                <button
                  type="button"
                  onClick={() => onMeetAuthor(book)}
                  style={{
                    backgroundColor: palette.glassBg,
                    borderColor: palette.glassBorder,
                  }}
                  className={`${
                    isCarouselCard ? 'min-h-[42px] px-3.5 py-2 text-xs sm:text-sm' : 'min-h-[48px] px-5 py-3 text-sm'
                  } rounded-lg border backdrop-blur-md font-medium text-[#FAF8F4] inline-flex items-center justify-center sm:justify-start gap-2 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/20 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`}
                >
                  <UserIcon className="w-4 h-4 opacity-85" strokeWidth={1.75} />
                  <span>{heroAuthorBtnLabel}</span>
                </button>
              )}

              {heroShowMoreBtn && buyLinks.length > 0 && (
                buyLinks.length === 1 ? (
                  <a
                    href={buyLinks[0].url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${
                      isCarouselCard ? 'min-h-[42px] px-3.5 py-2 text-xs sm:text-sm' : 'min-h-[48px] px-5 py-3 text-sm'
                    } rounded-lg border border-white/25 bg-black/25 hover:bg-black/45 backdrop-blur-md font-medium text-[#F2EDE3] inline-flex items-center justify-center sm:justify-start gap-2 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`}
                  >
                    <ShoppingBag className="w-4 h-4 opacity-85" strokeWidth={1.75} />
                    <span>{heroBuyBtnLabel}</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-75" strokeWidth={1.75} />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setBuyModalOpen(true)}
                    className={`${
                      isCarouselCard ? 'min-h-[42px] px-3.5 py-2 text-xs sm:text-sm' : 'min-h-[48px] px-5 py-3 text-sm'
                    } rounded-lg border border-white/25 bg-black/25 hover:bg-black/45 backdrop-blur-md font-medium text-[#F2EDE3] inline-flex items-center justify-center sm:justify-start gap-2 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`}
                  >
                    <ShoppingBag className="w-4 h-4 opacity-85" strokeWidth={1.75} />
                    <span>{heroBuyBtnLabel}</span>
                  </button>
                )
              )}
            </div>
          </div>

          {/* Right Foreground Visual Stage: Open Book Page + Standing Book Cover (Transparent PNGs) */}
          {hasForegroundShowcase && (
            <div className={`${isCarouselCard ? 'lg:col-span-6' : 'lg:col-span-7'} flex flex-col items-stretch justify-end gap-3 sm:gap-4`}>
              <div className="flex items-end justify-center lg:justify-end gap-3 sm:gap-5">
                {heroPageSrc && (
                  <img
                    src={heroPageSrc}
                    alt={`${book.title} open page preview`}
                    referrerPolicy="no-referrer"
                    onError={() => setPageImgError(true)}
                    className={`${
                      isCarouselCard
                        ? heroCoverSrc
                          ? 'w-[52%] max-w-[340px] max-h-[175px] sm:max-h-[240px] lg:max-h-[300px]'
                          : 'w-[80%] max-w-[380px] max-h-[200px] sm:max-h-[260px] lg:max-h-[320px]'
                        : heroCoverSrc
                        ? 'w-[55%] max-w-[520px] max-h-[34vh] sm:max-h-[44vh] lg:max-h-[54vh]'
                        : 'w-[90%] max-w-[560px] max-h-[44vh] sm:max-h-[54vh]'
                    } h-auto object-contain object-bottom pointer-events-none select-none`}
                  />
                )}
                {heroCoverSrc && (
                  <img
                    src={heroCoverSrc}
                    alt={`${book.title} standing cover`}
                    referrerPolicy="no-referrer"
                    onError={() => setCoverImgError(true)}
                    className={`${
                      isCarouselCard
                        ? 'w-[78%] sm:w-auto max-w-[340px] max-h-[250px] sm:max-h-[330px] lg:max-h-[400px]'
                        : heroPageSrc
                        ? 'w-[41%] max-w-[360px] max-h-[40vh] sm:max-h-[52vh] lg:max-h-[64vh]'
                        : 'w-[74%] max-w-[380px] max-h-[54vh] lg:max-h-[64vh]'
                    } h-auto object-contain object-bottom pointer-events-none select-none`}
                  />
                )}
              </div>

              {hasMultipleShowcase && showcaseBooks && onSelectShowcaseIndex && (
                <div className="flex items-center justify-between sm:justify-end gap-4 pt-1 shrink-0">
                  <div className="flex items-center gap-2">
                    {showcaseBooks.map((item, idx) => {
                      const isActive = idx === activeShowcaseIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectShowcaseIndex(idx)}
                          aria-label={`Feature ${item.title}`}
                          className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                            isActive ? 'w-8 bg-white' : 'w-2.5 bg-white/40 hover:bg-white/75'
                          }`}
                        />
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono tabular-nums text-white/75 mr-1">
                      {String(activeShowcaseIndex + 1).padStart(2, '0')} /{' '}
                      {String(totalShowcase).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      onClick={goPrev}
                      aria-label="Previous featured book cover"
                      className="w-11 h-11 rounded-full border border-white/25 bg-black/30 hover:bg-black/55 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      aria-label="Next featured book cover"
                      className="w-11 h-11 rounded-full border border-white/25 bg-black/30 hover:bg-black/55 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Right Bottom Edition Switcher (Home Showcase Only, when single-image mode) */}
          {!hasForegroundShowcase && hasMultipleShowcase && showcaseBooks && onSelectShowcaseIndex && (
            <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 lg:pb-1 shrink-0">
              <div className="flex items-center gap-2">
                {showcaseBooks.map((item, idx) => {
                  const isActive = idx === activeShowcaseIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectShowcaseIndex(idx)}
                      aria-label={`Feature ${item.title}`}
                      className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                        isActive ? 'w-8 bg-white' : 'w-2.5 bg-white/40 hover:bg-white/75'
                      }`}
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-mono tabular-nums text-white/75 mr-1">
                  {String(activeShowcaseIndex + 1).padStart(2, '0')} /{' '}
                  {String(totalShowcase).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous featured book cover"
                  className="w-11 h-11 rounded-full border border-white/25 bg-black/30 hover:bg-black/55 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next featured book cover"
                  className="w-11 h-11 rounded-full border border-white/25 bg-black/30 hover:bg-black/55 backdrop-blur-md text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Optional Edition Modal triggered by Hero Explore CTA when heroExploreAction === 'modal' */}
      {editionModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="hero-edition-modal-title"
          onClick={() => setEditionModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 select-text"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-[#FAFAF8] text-[#161615] border border-[#E5E1D8] rounded-2xl shadow-2xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E1D8] pb-4">
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium">
                  {customEyebrow || `${book.category} · ${pubYear} · ${publisherName}`}
                </p>
                <h2
                  id="hero-edition-modal-title"
                  className="font-serif text-2xl sm:text-3xl font-semibold text-[#161615]"
                >
                  {book.title}
                </h2>
                <p className="font-serif italic text-base text-[#5A5751]">by {authorName}</p>
              </div>

              <button
                type="button"
                onClick={() => setEditionModalOpen(false)}
                aria-label="Close edition overview"
                className="w-9 h-9 rounded-lg border border-[#D8D3C8] text-[#5A5751] hover:text-[#161615] hover:bg-[#F3F1EC] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <MarkdownRenderer
              content={book.description}
              preserveLineBreaks
              className="text-sm sm:text-base text-[#3E3B36]"
            />

            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E5E1D8] text-xs">
              <div>
                <dt className="text-[#736E65] mb-0.5">Publisher</dt>
                <dd className="font-medium text-[#161615]">{publisherName}</dd>
              </div>
              {book.format && (
                <div>
                  <dt className="text-[#736E65] mb-0.5">Binding</dt>
                  <dd className="font-medium text-[#161615]">{book.format}</dd>
                </div>
              )}
              {book.pages && (
                <div>
                  <dt className="text-[#736E65] mb-0.5">Extent</dt>
                  <dd className="font-mono tabular-nums text-[#161615]">{book.pages} pages</dd>
                </div>
              )}
              {book.isbn && (
                <div className="col-span-2 sm:col-span-3">
                  <dt className="text-[#736E65] mb-0.5">ISBN-13</dt>
                  <dd className="font-mono tabular-nums text-[#161615]">{book.isbn}</dd>
                </div>
              )}
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E1D8]">
              <button
                type="button"
                onClick={() => {
                  setEditionModalOpen(false);
                  onMeetAuthor(book);
                }}
                className="px-4 h-10 text-xs sm:text-sm font-medium border border-[#D8D3C8] rounded-lg hover:bg-[#F3F1EC] text-[#161615] cursor-pointer"
              >
                {heroAuthorBtnLabel}
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditionModalOpen(false);
                  onExploreBook(book);
                }}
                className="inline-flex items-center gap-2 px-5 h-10 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors cursor-pointer"
              >
                <span>View Full Dossier &amp; Plates</span>
                <ArrowDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Buy Options Modal when multiple retailers are available */}
      {buyModalOpen && buyLinks.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="hero-buy-modal-title"
          onClick={() => setBuyModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 select-text"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#FAFAF8] text-[#161615] border border-[#E5E1D8] rounded-2xl shadow-2xl p-6 sm:p-7 space-y-5"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E1D8] pb-4">
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium">
                  Available Booksellers
                </p>
                <h2
                  id="hero-buy-modal-title"
                  className="font-serif text-2xl font-semibold text-[#161615]"
                >
                  {book.title}
                </h2>
                <p className="font-serif italic text-sm text-[#5A5751]">by {authorName}</p>
              </div>
              <button
                type="button"
                onClick={() => setBuyModalOpen(false)}
                aria-label="Close purchase links"
                className="w-9 h-9 rounded-lg border border-[#D8D3C8] text-[#5A5751] hover:text-[#161615] hover:bg-[#F3F1EC] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {buyLinks.map((item) => (
                <a
                  key={`${item.label}-${item.url}`}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-[#D8D3C8] bg-white hover:border-[#161615] hover:bg-[#F3F1EC] text-sm font-medium text-[#161615] flex items-center justify-between gap-3 transition-colors"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <ShoppingBag className="w-4 h-4 text-[#B83B28]" strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </span>
                  <ExternalLink className="w-4 h-4 text-[#736E65]" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
