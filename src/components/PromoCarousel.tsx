import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { PromoSlide } from '../types/store';
import { BookImage } from './BookImage';

interface PromoCarouselProps {
  slides: PromoSlide[];
  onSelectSlideAction: (slide: PromoSlide) => void;
}

export const PromoCarousel: React.FC<PromoCarouselProps> = ({
  slides,
  onSelectSlideAction,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  const total = slides.length;
  const safeIndex = total > 0 ? Math.min(activeIndex, total - 1) : 0;

  useEffect(() => {
    if (activeIndex >= total && total > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, total]);

  useEffect(() => {
    if (isPaused || total <= 1) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % total);
    }, 6500);

    return () => window.clearInterval(timer);
  }, [isPaused, total]);

  const goPrev = () => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  const goNext = () => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev + 1) % total);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (total <= 1 || e.touches.length !== 1) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    setIsPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (total <= 1 || touchStartX.current === null || touchStartY.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
    const deltaX = endX - touchStartX.current;
    const deltaY = endY - touchStartY.current;

    if (Math.abs(deltaX) > 40 && Math.abs(deltaX) > Math.abs(deltaY)) {
      if (deltaX < 0) {
        goNext();
      } else {
        goPrev();
      }
    }

    touchStartX.current = null;
    touchStartY.current = null;
    setIsPaused(false);
  };

  const currentSlide = slides[safeIndex] ?? slides[0];
  if (!currentSlide) return null;

  return (
    <section
      aria-label="Featured Publishing Releases"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative w-full max-w-[1280px] mx-auto px-3.5 sm:px-8 pt-4 sm:pt-6 pb-2 sm:pb-4"
    >
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative overflow-hidden rounded-xl bg-[#161615] min-h-[380px] sm:min-h-0 sm:aspect-[16/8] lg:aspect-[16/7] touch-pan-y"
      >
        {/* Slides Track */}
        <div
          className="flex h-full min-h-[380px] sm:min-h-0 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{ transform: `translateX(-${safeIndex * 100}%)` }}
        >
          {slides.map((slide, index) => (
            <div key={slide.id} className="relative w-full h-full min-h-[380px] sm:min-h-0 shrink-0">
              <BookImage
                src={slide.image}
                alt={slide.headline}
                priority={index === 0}
                className="w-full h-full object-cover absolute inset-0"
              />
              {/* Measured contrast scrim for legible typography */}
              <div
                className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-black/20"
                aria-hidden="true"
              />

              <div className="relative z-10 h-full min-h-[380px] sm:min-h-0 flex flex-col justify-end p-5 pb-12 sm:p-10 lg:p-14 max-w-3xl text-[#FAFAF8]">
                <p className="text-[11px] sm:text-sm font-medium text-[#E5E1D8] mb-1.5 sm:mb-2 tracking-wide">
                  {slide.eyebrow}
                </p>
                <h1 className="font-serif text-2xl sm:text-4xl lg:text-5xl font-semibold tracking-tight leading-[1.12] mb-2 sm:mb-3">
                  {slide.headline}
                </h1>
                <p className="text-xs sm:text-base text-[#E5E1D8] max-w-xl leading-relaxed mb-4 sm:mb-5 line-clamp-2 sm:line-clamp-none">
                  {slide.subtitle}
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectSlideAction(slide)}
                    className="inline-flex items-center gap-2 px-4 sm:px-5 min-h-[44px] sm:min-h-0 sm:py-2.5 text-xs sm:text-sm font-medium bg-[#B83B28] text-white rounded-lg hover:bg-[#9F3120] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <span>{slide.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Overlay Controls (Left / Right) */}
        {total > 1 && (
          <div className="pointer-events-none z-20 absolute top-4 sm:inset-y-0 right-4 sm:inset-x-5 flex items-center sm:justify-between gap-2">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous promotion slide"
              className="pointer-events-auto w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next promotion slide"
              className="pointer-events-auto w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Indicators */}
        {total > 1 && (
          <div
            className="z-20 absolute bottom-4 left-5 sm:left-auto sm:bottom-8 sm:right-10 flex items-center gap-2"
            role="tablist"
            aria-label="Promotion slide indicators"
          >
            {slides.map((slide, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Show slide ${idx + 1}: ${slide.headline}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    active ? 'w-8 bg-white' : 'w-2.5 bg-white/45 hover:bg-white/75'
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
