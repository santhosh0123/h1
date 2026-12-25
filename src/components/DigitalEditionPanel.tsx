import React, { Suspense, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { BookOpenText, Lock, ShieldCheck, Tablet, X } from 'lucide-react';
import { BookProduct } from '../types/store';
import {
  EbookSettings,
  fetchEbookSettings,
  formatEbookPrice,
  hasEbookAccess,
} from '../services/ebookService';

// The reader is only downloaded when someone opens a book
const FlipbookReader = React.lazy(() => import('./FlipbookReader'));

interface DigitalEditionPanelProps {
  product: BookProduct;
  currentUser: User | null;
  isAdmin: boolean;
  onSignInGoogle: () => Promise<User | null>;
  onNavigatePath: (path: string) => void;
}

export const DigitalEditionPanel: React.FC<DigitalEditionPanelProps> = ({
  product,
  currentUser,
  isAdmin,
  onSignInGoogle,
  onNavigatePath,
}) => {
  const [settings, setSettings] = useState<EbookSettings | null>(null);
  const [owned, setOwned] = useState(false);
  const [readerOpen, setReaderOpen] = useState(false);
  const [buyOpen, setBuyOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSettings(null);
    fetchEbookSettings(product.id)
      .then((s) => !cancelled && setSettings(s))
      .catch(() => !cancelled && setSettings(null));
    return () => {
      cancelled = true;
    };
  }, [product.id]);

  useEffect(() => {
    let cancelled = false;
    setOwned(false);
    if (currentUser?.emailVerified) {
      void hasEbookAccess(currentUser.uid, product.id).then((v) => !cancelled && setOwned(v));
    }
    return () => {
      cancelled = true;
    };
  }, [currentUser, product.id]);

  const hasPages = Boolean(settings && settings.pageCount > 0);
  const canRead = hasPages && (owned || isAdmin);
  const onSale = Boolean(settings?.enabled && hasPages && settings.price > 0);

  // Nothing to show: no e-book, or it is off sale and this reader does not own it
  if (!settings || (!onSale && !canRead)) return null;

  const aspect =
    settings.pageWidth && settings.pageHeight ? settings.pageWidth / settings.pageHeight : 0.7;

  return (
    <section
      aria-label="Digital edition"
      className="mt-2 border border-[#E5E1D8] bg-white rounded-xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex items-start gap-3">
        <Tablet className="w-5 h-5 text-[#B83B28] mt-0.5 shrink-0" strokeWidth={1.75} />
        <div className="space-y-1">
          <h3 className="font-serif text-lg font-semibold text-[#161615]">Digital edition</h3>
          <p className="text-xs sm:text-sm text-[#6B665D] leading-relaxed">
            Read the complete book online as a page-turning flipbook, on any device, from your
            account. {settings.pageCount} pages. Online reading only — no download.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {canRead ? (
          <button
            type="button"
            onClick={() => setReaderOpen(true)}
            className="inline-flex items-center gap-2 px-4 min-h-[44px] text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors cursor-pointer"
          >
            <BookOpenText className="w-4 h-4" strokeWidth={1.75} />
            <span>{owned ? 'Read e-book' : 'Open e-book (admin preview)'}</span>
          </button>
        ) : null}
        {onSale && !owned && (
          <button
            type="button"
            onClick={() => setBuyOpen(true)}
            className="inline-flex items-center gap-2 px-4 min-h-[44px] text-xs sm:text-sm font-medium bg-[#B83B28] hover:bg-[#7A3222] text-white rounded-lg transition-colors cursor-pointer"
          >
            <Lock className="w-4 h-4" strokeWidth={1.75} />
            <span>Buy e-book · {formatEbookPrice(settings.price, settings.currency)}</span>
          </button>
        )}
        {isAdmin && !settings.enabled && (
          <span className="text-xs text-[#9F3120]">Not on sale — only owners and admins see this.</span>
        )}
      </div>

      {buyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ebook-buy-title"
          className="fixed inset-0 z-[150] bg-black/50 flex items-center justify-center p-4"
          onClick={() => setBuyOpen(false)}
        >
          <div
            className="bg-white rounded-xl max-w-md w-full p-6 sm:p-7 space-y-4 text-[#161615]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id="ebook-buy-title" className="font-serif text-xl font-semibold">
                Buy the digital edition
              </h2>
              <button
                type="button"
                onClick={() => setBuyOpen(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg border border-[#E5E1D8] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[#5A5751] leading-relaxed">
              <strong>{product.title}</strong> —{' '}
              {formatEbookPrice(settings.price, settings.currency)}. After purchase the book is
              added to your account and can be read online in this site&apos;s flipbook reader.
            </p>
            <div className="rounded-lg bg-[#F8F6F1] border border-[#ECE8DF] p-4 text-sm text-[#5A5751] space-y-2">
              <p className="font-medium text-[#161615]">Online payment is not open yet.</p>
              <p>
                Card checkout is coming soon. Nothing will be charged and no order is placed from
                this window.
              </p>
            </div>
            {!currentUser && (
              <button
                type="button"
                onClick={() => void onSignInGoogle()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 min-h-[44px] text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg cursor-pointer"
              >
                Sign in to buy when checkout opens
              </button>
            )}
            <button
              type="button"
              disabled
              className="w-full inline-flex items-center justify-center gap-2 px-4 min-h-[44px] text-sm font-medium bg-[#B83B28] text-white rounded-lg opacity-50 cursor-not-allowed"
            >
              <ShieldCheck className="w-4 h-4" />
              Pay {formatEbookPrice(settings.price, settings.currency)} — coming soon
            </button>
            <p className="text-xs text-[#6B665D] leading-relaxed">
              Buying the e-book gives you a personal licence to read it online; see our{' '}
              <button
                type="button"
                className="underline cursor-pointer"
                onClick={() => { setBuyOpen(false); onNavigatePath('/terms'); }}
              >
                Terms &amp; Conditions
              </button>{' '}
              and{' '}
              <button
                type="button"
                className="underline cursor-pointer"
                onClick={() => { setBuyOpen(false); onNavigatePath('/privacy'); }}
              >
                Privacy Policy
              </button>
              .
            </p>
          </div>
        </div>
      )}

      {readerOpen && currentUser && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[200] bg-[#1C1B19] flex items-center justify-center text-white/70 text-sm">
              Opening the book…
            </div>
          }
        >
          <FlipbookReader
            productId={product.id}
            title={product.title}
            pageCount={settings.pageCount}
            pageAspect={aspect}
            watermarkText={currentUser.email || currentUser.uid}
            onClose={() => setReaderOpen(false)}
          />
        </Suspense>
      )}
    </section>
  );
};
