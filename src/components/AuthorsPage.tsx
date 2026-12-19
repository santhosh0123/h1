import React, { useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Mail,
  MapPin,
} from 'lucide-react';
import { AUTHOR_BIOS } from '../data/catalogSeed';
import {
  AppView,
  AuthorProfile,
  BookProduct,
  getBookSlug,
  slugifyAuthorName,
  StorefrontSettings,
} from '../types/store';
import { BookImage } from './BookImage';
import { InlineMarkdown, stripBlockPrefixes } from './MarkdownRenderer';
import { SocialLinksRow } from './SocialLinksRow';
import { sanitizeContactEmail } from '../utils/urlSanitizer';

interface AuthorsPageProps {
  books: BookProduct[];
  selectedAuthorSlug: string | null;
  storefrontSettings?: StorefrontSettings;
  onSelectAuthor: (authorName: string) => void;
  onBackToAuthors: () => void;
  onSelectBook: (book: BookProduct, event?: React.MouseEvent<HTMLElement>) => void;
  onNavigate?: (view: AppView) => void;
}

export function buildAuthorProfiles(books: BookProduct[]): AuthorProfile[] {
  const bySlug = new Map<string, AuthorProfile>();

  for (const book of books) {
    const rawName = book.author?.trim() || 'h1 Editorial';
    const slug = slugifyAuthorName(rawName);
    const meta = AUTHOR_BIOS[rawName];

    const existing = bySlug.get(slug);
    if (existing) {
      existing.books.push(book);
      continue;
    }

    bySlug.set(slug, {
      slug,
      name: rawName,
      discipline: meta?.discipline || `${book.category} Author`,
      location: meta?.location || 'London & Zurich',
      bio:
        meta?.bio ||
        `${rawName} publishes literary monographs and archival editions with h1 Publishing, contributing enduring scholarship and visual craft to the ${book.category} list.`,
      quote: meta?.quote,
      books: [book],
    });
  }

  return Array.from(bySlug.values()).sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  );
}

export const AuthorsPage: React.FC<AuthorsPageProps> = ({
  books,
  selectedAuthorSlug,
  storefrontSettings,
  onSelectAuthor,
  onBackToAuthors,
  onSelectBook,
  onNavigate,
}) => {
  const authors = useMemo(() => buildAuthorProfiles(books), [books]);

  const activeAuthor = useMemo(() => {
    if (!selectedAuthorSlug) return null;
    const target = selectedAuthorSlug.toLowerCase();
    return authors.find((a) => a.slug === target) ?? null;
  }, [authors, selectedAuthorSlug]);

  const contactEmail =
    sanitizeContactEmail(storefrontSettings?.contactEmail) || 'press@h1publishing.com';

  if (activeAuthor) {
    return (
      <main className="max-w-[1200px] mx-auto px-4 sm:px-8 py-8 sm:py-14 space-y-12">
        {/* Back Breadcrumb */}
        <div className="border-b border-[#E5E1D8] pb-4 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToAuthors}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#5A5751] hover:text-[#161615] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615] rounded-xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Contact &amp; Authors</span>
          </button>

          <a
            href={`mailto:${contactEmail}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A5751] hover:text-[#161615] transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>{contactEmail}</span>
          </a>
        </div>

        {/* Author Portrait / Monograph Dossier */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium">
                <span>{activeAuthor.discipline}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {activeAuthor.location}
                </span>
              </div>
              <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#161615] leading-[1.06] tracking-tight">
                {activeAuthor.name}
              </h1>
            </div>

            <p className="text-base sm:text-lg leading-relaxed text-[#3E3B36] first-letter:text-5xl first-letter:font-serif first-letter:font-semibold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-none first-letter:text-[#161615]">
              {activeAuthor.bio}
            </p>

            {activeAuthor.quote && (
              <blockquote className="py-6 border-y border-[#E5E1D8] font-serif italic text-xl sm:text-2xl text-[#292724] leading-snug">
                “{activeAuthor.quote}”
              </blockquote>
            )}
          </div>

          {/* Author's Lead Cover Plate */}
          <div className="lg:col-span-5">
            {activeAuthor.books[0] && (
              <a
                href={`/books/${getBookSlug(activeAuthor.books[0])}`}
                onClick={(e) => onSelectBook(activeAuthor.books[0], e)}
                className="block w-full text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615] rounded-xl"
              >
                <div className="aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#F3F1EC] border border-[#E5E1D8] mb-3 transition-transform duration-300 group-hover:-translate-y-0.5">
                  <BookImage
                    src={activeAuthor.books[0].images[0] || ''}
                    alt={activeAuthor.books[0].title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs font-serif italic text-[#6B665D]">
                  Featured Cover — {activeAuthor.books[0].title} ({activeAuthor.books[0].publicationYear || 2026})
                </p>
              </a>
            )}
          </div>
        </section>

        {/* Published Works Bibliography */}
        <section className="pt-10 border-t border-[#E5E1D8] space-y-6">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium">
              Bibliography
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#161615]">
              Publications by {activeAuthor.name}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {activeAuthor.books.map((book) => (
              <article key={book.id} className="group">
                <a
                  href={`/books/${getBookSlug(book)}`}
                  onClick={(e) => onSelectBook(book, e)}
                  className="w-full text-left flex flex-col justify-between h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615] rounded-xl"
                >
                  <div>
                    <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#F3F1EC] border border-[#E5E1D8] mb-3.5 transition-transform duration-200 group-hover:-translate-y-0.5">
                      <BookImage
                        src={book.images[0] || ''}
                        alt={book.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <p className="text-xs text-[#6B665D] mb-1">
                      {book.category} · {book.publicationYear || 2026}
                    </p>
                    <h3 className="font-serif text-xl font-semibold text-[#161615] group-hover:text-[#7A3222] transition-colors mb-2">
                      {book.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5A5751] line-clamp-2 leading-relaxed">
                      <InlineMarkdown
                        text={stripBlockPrefixes(book.description)}
                        allowLinks={false}
                      />
                    </p>
                  </div>
                  <div className="pt-3 mt-3 border-t border-[#ECE8DF] flex items-center justify-between text-xs font-medium text-[#161615]">
                    <span>{book.publisher || 'h1 Publishing'}</span>
                    <span className="inline-flex items-center gap-1 group-hover:text-[#7A3222]">
                      <span>Open Edition</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </a>
              </article>
            ))}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="max-w-[1280px] mx-auto px-4 sm:px-8 py-8 sm:py-14 space-y-12 sm:space-y-14">
      {/* Merged Contact & Authors Hero Section */}
      <section className="border-b border-[#E5E1D8] pb-10 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-xs font-mono text-[#736E65]">h1publishing.com/contact</p>
            <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#161615] tracking-tight">
              Contact &amp; Authors
            </h1>
            <p className="text-sm sm:text-base text-[#5A5751] leading-relaxed">
              Reach the editorial desk at h1 Publishing for press, rights, or contributor correspondence, and explore the writers, architects, and naturalists shaping our catalogue.
            </p>
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="inline-flex items-center gap-2 px-4 h-10 text-xs sm:text-sm font-medium border border-[#D8D3C8] bg-white hover:border-[#161615] text-[#161615] rounded-lg transition-colors self-start lg:self-end whitespace-nowrap cursor-pointer"
            >
              <span>About h1 Publishing</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Contact Details Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white border border-[#E5E1D8] rounded-xl p-5 sm:p-6 space-y-2">
            <p className="text-xs uppercase tracking-[0.12em] text-[#736E65] font-medium">
              Editorial &amp; Rights Desk
            </p>
            <p className="text-sm text-[#5A5751] leading-relaxed">
              For review copies, translation rights, and manuscript inquiries:
            </p>
            <a
              href={`mailto:${contactEmail}`}
              className="inline-flex items-center gap-2 pt-1 text-sm font-medium text-[#161615] hover:text-[#B83B28] transition-colors break-all"
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span>{contactEmail}</span>
            </a>
          </div>

          <div className="bg-white border border-[#E5E1D8] rounded-xl p-5 sm:p-6 space-y-2">
            <p className="text-xs uppercase tracking-[0.12em] text-[#736E65] font-medium">
              Contributor Liaison
            </p>
            <p className="text-sm text-[#5A5751] leading-relaxed">
              Direct author speaking requests and exhibition monograph commissions through the h1 Publishing press office.
            </p>
          </div>

          <div className="bg-white border border-[#E5E1D8] rounded-xl p-5 sm:p-6 space-y-2.5">
            <p className="text-xs uppercase tracking-[0.12em] text-[#736E65] font-medium">
              Dispatches &amp; Channels
            </p>
            <div className="pt-1">
              <SocialLinksRow
                settings={storefrontSettings}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-[#45423D]"
                emptyFallback={<span className="text-xs text-[#736E65]">h1publishing.com</span>}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Authors & Contributors Directory inside Contact */}
      <section id="authors" className="space-y-6 sm:space-y-8 scroll-mt-24">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium">
            Authors &amp; Contributors ({authors.length})
          </p>
          <h2 className="font-serif text-2xl sm:text-4xl font-semibold text-[#161615] tracking-tight">
            Writers, Draughtsmen &amp; Naturalists
          </h2>
          <p className="text-sm text-[#5A5751] leading-relaxed">
            Meet the historians, typographers, botanists, and novelists published by h1 Publishing.
          </p>
        </div>

        {authors.length === 0 ? (
          <div className="py-16 text-center space-y-2 border border-[#E5E1D8] bg-white rounded-xl">
            <BookOpen className="w-6 h-6 text-[#8A8479] mx-auto" strokeWidth={1.5} />
            <p className="text-sm text-[#6B665D]">No published authors listed yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {authors.map((author) => {
              const leadBook = author.books[0];
              return (
                <article
                  key={author.slug}
                  className="bg-white border border-[#E5E1D8] rounded-xl overflow-hidden flex flex-col justify-between group hover:border-[#C5BFB3] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectAuthor(author.name)}
                    className="text-left flex-1 flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615]"
                  >
                    <div>
                      {leadBook && (
                        <div className="aspect-[16/9] w-full overflow-hidden bg-[#EFECE5] border-b border-[#E5E1D8]">
                          <BookImage
                            src={leadBook.images[0] || ''}
                            alt={`${author.name} — ${leadBook.title}`}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                        </div>
                      )}
                      <div className="p-5 sm:p-6 space-y-2.5">
                        <p className="text-xs text-[#736E65]">
                          {author.discipline} · {author.location}
                        </p>
                        <h3 className="font-serif text-2xl font-semibold text-[#161615] group-hover:text-[#7A3222] transition-colors">
                          {author.name}
                        </h3>
                        <p className="text-sm text-[#5A5751] line-clamp-3 leading-relaxed">
                          {author.bio}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 sm:px-6 py-4 border-t border-[#ECE8DF] flex items-center justify-between text-xs font-medium text-[#161615]">
                      <span className="text-[#6B665D] tabular-nums">
                        {author.books.length}{' '}
                        {author.books.length === 1 ? 'Publication' : 'Publications'}
                      </span>
                      <span className="inline-flex items-center gap-1.5 group-hover:text-[#7A3222]">
                        <span>Meet the Author</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};
