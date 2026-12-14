import React, { useRef } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { BookProduct } from '../types/store';
import { BookImage } from './BookImage';

interface CategoryCarouselProps {
  category: string;
  books: BookProduct[];
  onSelectBook: (book: BookProduct) => void;
}

export const CategoryCarousel: React.FC<CategoryCarouselProps> = ({
  category,
  books,
  onSelectBook,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const scrollTrack = (direction: 'prev' | 'next') => {
    const el = trackRef.current;
    if (!el) return;
    const firstCard = el.querySelector<HTMLElement>('article');
    const cardStep = firstCard ? firstCard.offsetWidth + 16 : 280;
    const step = el.clientWidth < 640 ? cardStep : Math.max(cardStep, el.clientWidth * 0.75);

    if (direction === 'prev' && el.scrollLeft <= 4) {
      el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' });
      return;
    }
    if (direction === 'next' && el.scrollLeft + el.clientWidth >= el.scrollWidth - 4) {
      el.scrollTo({ left: 0, behavior: 'smooth' });
      return;
    }

    el.scrollBy({
      left: direction === 'next' ? step : -step,
      behavior: 'smooth',
    });
  };

  if (books.length === 0) return null;

  return (
    <section
      aria-labelledby={`cat-${category.replace(/\s+/g, '-').toLowerCase()}`}
      className="py-7 sm:py-9 border-t border-[#E5E1D8]"
    >
      {/* Top Row: Category Title + Edition Count + Carousel Controls */}
      <div className="flex items-end justify-between gap-4 mb-5 sm:mb-6">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-medium text-[#736E65] tabular-nums">
            {books.length} {books.length === 1 ? 'Publication' : 'Publications'}
          </p>
          <h2
            id={`cat-${category.replace(/\s+/g, '-').toLowerCase()}`}
            className="font-serif text-xl sm:text-3xl font-semibold text-[#161615] tracking-tight truncate"
          >
            {category}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => scrollTrack('prev')}
            aria-label={`Scroll ${category} left`}
            className="w-11 h-11 sm:w-10 sm:h-10 rounded-lg border border-[#D8D3C8] bg-white text-[#161615] hover:bg-[#F3F1EC] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollTrack('next')}
            aria-label={`Scroll ${category} right`}
            className="w-11 h-11 sm:w-10 sm:h-10 rounded-lg border border-[#D8D3C8] bg-white text-[#161615] hover:bg-[#F3F1EC] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Editorial Showcase Track (No prices or store badges) */}
      <div
        ref={trackRef}
        className="flex gap-4 sm:gap-6 overflow-x-auto no-scrollbar snap-x snap-proximity md:snap-mandatory overscroll-x-contain touch-pan-x pb-2"
      >
        {books.map((book) => (
          <article
            key={book.id}
            className="snap-start shrink-0 w-[75vw] max-w-[300px] sm:max-w-none sm:w-[46%] lg:w-[31.5%] flex flex-col justify-between group"
          >
            <button
              type="button"
              onClick={() => onSelectBook(book)}
              className="w-full h-full flex flex-col justify-between text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615] rounded-xl"
            >
              <div className="w-full">
                <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#F3F1EC] border border-[#E5E1D8] mb-3.5 sm:mb-4 transition-transform duration-200 group-hover:-translate-y-0.5">
                  <BookImage
                    src={book.images[0] || ''}
                    alt={book.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Unboxed Editorial Metadata */}
                <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-[#6B665D] mb-1">
                  <span className="truncate">{book.author || 'h1 Editorial'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums shrink-0">{book.publicationYear || 2026}</span>
                </div>

                <h3 className="font-serif text-base sm:text-xl font-semibold text-[#161615] leading-snug group-hover:text-[#7A3222] transition-colors line-clamp-2 mb-2">
                  {book.title}
                </h3>
              </div>

              <div className="w-full pt-2.5 flex items-center justify-between gap-2 border-t border-[#ECE8DF] text-xs text-[#5A5751]">
                <span className="truncate">{book.publisher || 'h1 Publishing'}</span>
                <span className="inline-flex items-center gap-1 font-medium group-hover:text-[#7A3222] transition-colors whitespace-nowrap shrink-0">
                  <span>Open Edition</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </button>
          </article>
        ))}
      </div>
    </section>
  );
};
