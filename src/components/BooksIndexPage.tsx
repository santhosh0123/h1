import React, { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { BookProduct, getBookSlug, resolveBookLanguage } from '../types/store';
import { BookImage } from './BookImage';
import { InlineMarkdown, stripBlockPrefixes } from './MarkdownRenderer';

interface BooksIndexPageProps {
  books: BookProduct[];
  loading: boolean;
  onSelectBook: (book: BookProduct, event?: React.MouseEvent<HTMLElement>) => void;
}

type SortMode = 'alpha-asc' | 'alpha-desc' | 'year-desc';

export const BooksIndexPage: React.FC<BooksIndexPageProps> = ({
  books,
  loading,
  onSelectBook,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('alpha-asc');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('All');
  const [selectedLetter, setSelectedLetter] = useState<string>('All');

  const availableLanguages = useMemo(() => {
    const counts = new Map<string, number>();
    for (const book of books) {
      const lang = resolveBookLanguage(book);
      counts.set(lang, (counts.get(lang) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [books]);

  const booksMatchingLanguage = useMemo(() => {
    if (selectedLanguage === 'All') return books;
    return books.filter(
      (book) => resolveBookLanguage(book).toLowerCase() === selectedLanguage.toLowerCase()
    );
  }, [books, selectedLanguage]);

  const availableLetters = useMemo(() => {
    const letters = new Set<string>();
    for (const book of booksMatchingLanguage) {
      const first = book.title.trim().charAt(0).toUpperCase();
      if (/[A-Z]/.test(first)) {
        letters.add(first);
      }
    }
    return Array.from(letters).sort((a, b) => a.localeCompare(b));
  }, [booksMatchingLanguage]);

  const displayedBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = booksMatchingLanguage.filter((book) => {
      const first = book.title.trim().charAt(0).toUpperCase();
      const letterMatch = selectedLetter === 'All' || first === selectedLetter;
      const queryMatch =
        !q ||
        book.title.toLowerCase().includes(q) ||
        (book.author && book.author.toLowerCase().includes(q)) ||
        book.category.toLowerCase().includes(q) ||
        resolveBookLanguage(book).toLowerCase().includes(q);
      return letterMatch && queryMatch;
    });

    return [...filtered].sort((a, b) => {
      if (sortMode === 'alpha-asc') {
        return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
      }
      if (sortMode === 'alpha-desc') {
        return b.title.localeCompare(a.title, undefined, { sensitivity: 'base' });
      }
      const yearDiff = (b.publicationYear || 2026) - (a.publicationYear || 2026);
      if (yearDiff !== 0) return yearDiff;
      return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
    });
  }, [booksMatchingLanguage, searchQuery, selectedLetter, sortMode]);

  return (
    <main className="max-w-[1280px] mx-auto px-4 sm:px-8 py-8 sm:py-14 space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="border-b border-[#E5E1D8] pb-5 sm:pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium">
            Complete Archive
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#161615] tracking-tight">
            Publications ({displayedBooks.length})
          </h1>
          <p className="text-sm text-[#5A5751]">
            Alphabetical catalogue of h1 Publishing monographs, natural history plates, essays, and chronicles.
          </p>
        </div>

        {/* Search & Editorial Sort Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full md:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#8A8479] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search titles or authors..."
              aria-label="Search all publications"
              className="w-full pl-9 pr-3.5 h-10 text-sm bg-white border border-[#D8D3C8] rounded-lg text-[#161615] placeholder:text-[#8A8479] focus:outline-none focus:ring-2 focus:ring-[#161615]"
            />
          </div>

          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            aria-label="Sort publications"
            className="h-10 px-3 text-xs sm:text-sm font-medium bg-white border border-[#D8D3C8] rounded-lg text-[#161615] focus:outline-none focus:ring-2 focus:ring-[#161615]"
          >
            <option value="alpha-asc">Title: A – Z</option>
            <option value="alpha-desc">Title: Z – A</option>
            <option value="year-desc">Publication Year: Newest</option>
          </select>

          <select
            value={selectedLanguage}
            onChange={(e) => {
              setSelectedLanguage(e.target.value);
              setSelectedLetter('All');
            }}
            aria-label="Filter publications by language"
            className="h-10 px-3 text-xs sm:text-sm font-medium bg-white border border-[#D8D3C8] rounded-lg text-[#161615] focus:outline-none focus:ring-2 focus:ring-[#161615]"
          >
            <option value="All">All Languages</option>
            {availableLanguages.map((lang) => (
              <option key={lang.name} value={lang.name}>
                {lang.name} ({lang.count})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Alphabetical A-Z Quick Filter */}
      {availableLetters.length > 1 && (
        <div
          role="group"
          aria-label="Filter by starting letter"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
        >
          <button
            type="button"
            onClick={() => setSelectedLetter('All')}
            className={`px-3 min-h-[34px] text-xs font-medium rounded-md border transition-colors shrink-0 cursor-pointer ${
              selectedLetter === 'All'
                ? 'bg-[#161615] text-white border-[#161615]'
                : 'bg-white text-[#5A5751] border-[#E5E1D8] hover:border-[#161615]'
            }`}
          >
            All
          </button>
          {availableLetters.map((letter) => (
            <button
              key={letter}
              type="button"
              onClick={() => setSelectedLetter(letter)}
              className={`w-9 min-h-[34px] text-xs font-mono font-medium rounded-md border transition-colors shrink-0 cursor-pointer ${
                selectedLetter === letter
                  ? 'bg-[#161615] text-white border-[#161615]'
                  : 'bg-white text-[#5A5751] border-[#E5E1D8] hover:border-[#161615]'
              }`}
            >
              {letter}
            </button>
          ))}
        </div>
      )}

      {/* Editorial Publications Grid (Zero prices, zero storefront checkout cards) */}
      {loading ? (
        <div className="py-16 text-center text-sm text-[#6B665D]">
          Loading h1 Publishing archive...
        </div>
      ) : displayedBooks.length === 0 ? (
        <div className="py-16 text-center space-y-3 border border-[#E5E1D8] bg-white rounded-xl">
          <h2 className="font-serif text-2xl font-semibold text-[#161615]">
            No titles found
          </h2>
          <p className="text-sm text-[#6B665D]">
            Clear your search, language, or starting letter filter to view all publications.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedLanguage('All');
              setSelectedLetter('All');
            }}
            className="px-4 py-2 text-xs font-medium bg-[#161615] text-white rounded-lg cursor-pointer"
          >
            Show All Publications
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-7 sm:gap-y-11">
          {displayedBooks.map((book) => (
            <article key={book.id} className="group flex flex-col justify-between">
              <a
                href={`/books/${getBookSlug(book)}`}
                onClick={(e) => onSelectBook(book, e)}
                className="w-full h-full flex flex-col justify-between text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615] rounded-xl"
              >
                <div className="w-full">
                  <div className="aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#F3F1EC] border border-[#E5E1D8] mb-3.5 transition-transform duration-200 group-hover:-translate-y-0.5">
                    <BookImage
                      src={book.images[0] || ''}
                      alt={book.title}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <p className="text-xs text-[#6B665D] truncate mb-1">
                    {book.author || 'h1 Editorial'} · {book.publicationYear || 2026} · {book.category}
                  </p>

                  <h2 className="font-serif text-xl font-semibold text-[#161615] leading-snug group-hover:text-[#7A3222] transition-colors line-clamp-2 mb-2">
                    {book.title}
                  </h2>

                  <p className="text-xs sm:text-sm text-[#5A5751] line-clamp-2 leading-relaxed mb-3">
                    <InlineMarkdown
                      text={stripBlockPrefixes(book.description)}
                      allowLinks={false}
                    />
                  </p>
                </div>

                <div className="w-full pt-2.5 flex items-center justify-between gap-2 border-t border-[#ECE8DF] text-xs text-[#5A5751]">
                  <span className="truncate">{book.publisher || 'h1 Publishing'}</span>
                  <span className="inline-flex items-center gap-1 font-medium group-hover:text-[#7A3222] transition-colors">
                    <span>Explore Book</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </a>
            </article>
          ))}
        </div>
      )}
    </main>
  );
};
