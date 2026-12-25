import React, { useEffect } from 'react';
import { User } from 'firebase/auth';
import { ArrowRight, BookOpen, Compass, ExternalLink, Layers, ShieldCheck, ShoppingBag } from 'lucide-react';
import {
  BookProduct,
  DEFAULT_PRODUCTION_SPECS,
  getBookSlug,
  StorefrontSettings,
} from '../types/store';
import { resolveBookBuyLinks } from '../utils/buyingLinks';
import { BookCoverHero } from './BookCoverHero';
import { BookImage } from './BookImage';
import { DigitalEditionPanel } from './DigitalEditionPanel';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ProductPageProps {
  product: BookProduct;
  relatedBooks: BookProduct[];
  storefrontSettings?: StorefrontSettings;
  onMorePublications: () => void;
  onMeetAuthor: (product: BookProduct) => void;
  onSelectBook: (product: BookProduct, event?: React.MouseEvent<HTMLElement>) => void;
  currentUser: User | null;
  isAdmin: boolean;
  onSignInGoogle: () => Promise<User | null>;
  onNavigatePath: (path: string) => void;
}

const SPEC_ICONS = [BookOpen, Layers, ShieldCheck, Compass];

export const ProductPage: React.FC<ProductPageProps> = ({
  product,
  relatedBooks,
  storefrontSettings,
  onMorePublications,
  onMeetAuthor,
  onSelectBook,
  currentUser,
  isAdmin,
  onSignInGoogle,
  onNavigatePath,
}) => {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product.id]);

  const scrollToBookDetails = () => {
    const el = document.getElementById('book-details');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const secondaryPlates = product.images.slice(1);
  const pubYear = product.publicationYear || 2026;
  const publisherName = product.publisher?.trim() || 'h1 Publishing';

  const resolvedSpecs =
    product.productionSpecs !== undefined
      ? product.productionSpecs
      : DEFAULT_PRODUCTION_SPECS;
  const showSpecsCard =
    product.showProductionSpecs !== false && resolvedSpecs.length > 0;
  const buyLinks = React.useMemo(
    () => resolveBookBuyLinks(product, storefrontSettings),
    [product, storefrontSettings]
  );

  return (
    <main className="flex-1">
      {/* Full-Viewport 100vh Book Cover Hero */}
      <BookCoverHero
        book={product}
        storefrontSettings={storefrontSettings}
        onExploreBook={scrollToBookDetails}
        onMeetAuthor={onMeetAuthor}
        onMorePublications={onMorePublications}
      />

      {/* Complete Book Edition Dossier Below Hero */}
      <div
        id="book-details"
        className="max-w-[1280px] mx-auto px-4 sm:px-8 py-12 sm:py-16 space-y-14 sm:space-y-16 scroll-mt-20"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Editorial Overview & Drop Cap Essay */}
          <div className={showSpecsCard ? 'lg:col-span-7 space-y-7' : 'lg:col-span-12 max-w-4xl space-y-7'}>
            <div className="space-y-4">
              <p className="text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium">
                Edition Synopsis &amp; Editorial Note
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#161615]">
                {product.title}
              </h2>
              <MarkdownRenderer
                content={product.description}
                variant="editorial"
                preserveLineBreaks
              />
            </div>

            {buyLinks.length > 0 && (
              <div className="pt-2 flex flex-wrap items-center gap-3">
                {buyLinks.map((item) => (
                  <a
                    key={`${item.label}-${item.url}`}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 min-h-[44px] text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors whitespace-nowrap"
                  >
                    <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
                    <span>{item.label}</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-75" />
                  </a>
                ))}
              </div>
            )}

            <DigitalEditionPanel
              product={product}
              currentUser={currentUser}
              isAdmin={isAdmin}
              onSignInGoogle={onSignInGoogle}
              onNavigatePath={onNavigatePath}
            />

            {/* Archival Colophon Specifications (No Prices / No Storefront Badges) */}
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5 pt-6 border-t border-[#E5E1D8] text-xs sm:text-sm">
              <div>
                <dt className="text-[#736E65] mb-1">Author</dt>
                <dd className="text-[#161615] font-medium">
                  <button
                    type="button"
                    onClick={() => onMeetAuthor(product)}
                    className="hover:underline text-left cursor-pointer"
                  >
                    {product.author || 'h1 Editorial'}
                  </button>
                </dd>
              </div>
              <div>
                <dt className="text-[#736E65] mb-1">Genre / Category</dt>
                <dd className="text-[#161615] font-medium">{product.category}</dd>
              </div>
              <div>
                <dt className="text-[#736E65] mb-1">Publication Year</dt>
                <dd className="text-[#161615] font-mono tabular-nums">{pubYear}</dd>
              </div>
              <div>
                <dt className="text-[#736E65] mb-1">Publisher</dt>
                <dd className="text-[#161615] font-medium">{publisherName}</dd>
              </div>
              {product.format && (
                <div>
                  <dt className="text-[#736E65] mb-1">Binding &amp; Trim</dt>
                  <dd className="text-[#161615] font-medium">{product.format}</dd>
                </div>
              )}
              {product.pages && (
                <div>
                  <dt className="text-[#736E65] mb-1">Extent</dt>
                  <dd className="text-[#161615] font-mono tabular-nums">
                    {product.pages} pages
                  </dd>
                </div>
              )}
              {product.isbn && (
                <div className="col-span-2 sm:col-span-3">
                  <dt className="text-[#736E65] mb-1">ISBN-13 Archive Record</dt>
                  <dd className="text-[#161615] font-mono tabular-nums">{product.isbn}</dd>
                </div>
              )}
            </dl>
          </div>

          {/* Customizable / Optional Per-Book Craft & Production Pillars */}
          {showSpecsCard && (
            <section
              aria-label="Production & Archival Standards"
              className="lg:col-span-5 border border-[#E5E1D8] bg-white rounded-xl divide-y divide-[#ECE8DF]"
            >
              {resolvedSpecs.map((spec, idx) => {
                const Icon = SPEC_ICONS[idx % SPEC_ICONS.length];
                return (
                  <div key={`${spec.title}-${idx}`} className="p-5 flex items-start gap-3.5">
                    <Icon
                      className="w-4 h-4 text-[#736E65] mt-0.5 shrink-0"
                      strokeWidth={1.75}
                    />
                    <div className="space-y-1">
                      <h3 className="font-sans text-sm font-semibold text-[#161615]">
                        {spec.title}
                      </h3>
                      {spec.detail && (
                        <p className="text-xs text-[#6B665D] leading-relaxed">
                          {spec.detail}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>
          )}
        </div>

        {/* Interior Spreads & Colophon Plates (Secondary Artwork Gallery) */}
        {secondaryPlates.length > 0 && (
          <section className="pt-10 border-t border-[#E5E1D8] space-y-6">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium">
                Interior Specimens
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#161615]">
                Spreads &amp; Archival Colophon
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
              {secondaryPlates.map((plateUrl, idx) => (
                <figure key={`${plateUrl}-${idx}`} className="space-y-2">
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#E5E1D8] bg-[#F3F1EC]">
                    <BookImage
                      src={plateUrl}
                      alt={`${product.title} — specimen plate ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <figcaption className="text-xs font-serif italic text-[#6B665D]">
                    Fig. {idx + 1} — Interior plate &amp; colophon study for {product.title}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* Further Reading in Same Genre */}
        {relatedBooks.length > 0 && (
          <section className="pt-10 border-t border-[#E5E1D8]">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium">
                  Related Publications
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#161615]">
                  More in {product.category}
                </h2>
              </div>

              <button
                type="button"
                onClick={onMorePublications}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#161615] hover:underline whitespace-nowrap cursor-pointer"
              >
                <span>All Publications</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex gap-4 overflow-x-auto no-scrollbar snap-x snap-proximity md:snap-mandatory overscroll-x-contain touch-pan-x sm:grid sm:grid-cols-3 sm:gap-6">
              {relatedBooks.slice(0, 3).map((item) => (
                <a
                  key={item.id}
                  href={`/books/${getBookSlug(item)}`}
                  onClick={(e) => onSelectBook(item, e)}
                  className="snap-start shrink-0 w-[56vw] max-w-[230px] sm:max-w-none sm:w-auto text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#161615] rounded-xl block"
                >
                  <div className="aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#F3F1EC] border border-[#E5E1D8] mb-3 transition-transform duration-200 group-hover:-translate-y-0.5">
                    <BookImage
                      src={item.images[0] || ''}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-xs text-[#6B665D] mb-1">
                    {item.author || 'h1 Editorial'} · {item.publicationYear || 2026}
                  </p>
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-serif text-lg font-semibold text-[#161615] group-hover:text-[#7A3222] transition-colors line-clamp-1">
                      {item.title}
                    </h3>
                    <ArrowRight className="w-3.5 h-3.5 text-[#736E65] shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
};
