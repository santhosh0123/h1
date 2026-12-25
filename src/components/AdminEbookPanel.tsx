import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { BookOpenText, FileUp, Loader2, Trash2, UserPlus, X } from 'lucide-react';
import { fetchAllUsersAdmin } from '../services/firestoreService';
import {
  deleteEbook,
  EBOOK_CURRENCIES,
  EbookAccessGrant,
  EbookCurrency,
  EbookSettings,
  fetchAllEbookGrantsAdmin,
  fetchEbookSettings,
  grantEbookAccess,
  revokeEbookAccess,
  saveEbookSaleSettings,
  uploadEbookFromPdf,
} from '../services/ebookService';
import { formatErrorMessage } from '../utils/errorMessage';

const FlipbookReader = React.lazy(() => import('./FlipbookReader'));

interface AdminEbookPanelProps {
  productId: string;
  productTitle: string;
  currentUser: User | null;
}

export const AdminEbookPanel: React.FC<AdminEbookPanelProps> = ({
  productId,
  productTitle,
  currentUser,
}) => {
  const [settings, setSettings] = useState<EbookSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [priceStr, setPriceStr] = useState('');
  const [currency, setCurrency] = useState<EbookCurrency>('USD');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [grants, setGrants] = useState<EbookAccessGrant[]>([]);
  const [grantEmail, setGrantEmail] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [s, allGrants] = await Promise.all([
        fetchEbookSettings(productId),
        fetchAllEbookGrantsAdmin(),
      ]);
      setSettings(s);
      setPriceStr(s && s.price > 0 ? String(s.price) : '');
      setCurrency(s?.currency ?? 'USD');
      setGrants(allGrants.filter((g) => g.productId === productId));
    } catch (err) {
      setError(formatErrorMessage(err, 'Could not load the digital edition.'));
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    void reload();
    return () => abortRef.current?.abort();
  }, [reload]);

  // Warn before leaving the page in the middle of an upload
  useEffect(() => {
    if (!progress) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [progress]);

  const pageCount = settings?.pageCount ?? 0;
  const price = Number(priceStr);

  const run = async (task: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await task();
    } catch (err) {
      setError(formatErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  const saveSale = (enabled: boolean) =>
    run(async () => {
      const saved = await saveEbookSaleSettings(productId, {
        enabled,
        price: Number.isFinite(price) ? price : 0,
        currency,
      });
      setSettings(saved);
      setMessage(enabled ? 'The e-book is on sale.' : 'E-book sales are switched off.');
    }, 'Could not save the e-book settings.');

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type && file.type !== 'application/pdf') {
      setError('Please choose a PDF file.');
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setProgress({ done: 0, total: 0 });
    void run(async () => {
      try {
        const saved = await uploadEbookFromPdf(
          productId,
          file,
          (p) => setProgress(p),
          controller.signal
        );
        setSettings(saved);
        setMessage(
          `Uploaded ${saved.pageCount} pages. The PDF itself was not uploaded — only page images.`
        );
      } catch (err) {
        // Show what is really stored now, since a failed upload may have changed it
        await reload();
        throw err;
      } finally {
        setProgress(null);
        abortRef.current = null;
      }
    }, 'The PDF could not be converted.');
  };

  const handleGrant = (e: React.SyntheticEvent) => {
    e.preventDefault();
    const email = grantEmail.trim().toLowerCase();
    if (!email) return;
    void run(async () => {
      const users = await fetchAllUsersAdmin();
      const match = users.find((u) => u.email.toLowerCase() === email);
      if (!match) {
        throw new Error(
          'No reader account uses that email. Ask them to sign in to the site once, then try again.'
        );
      }
      await grantEbookAccess({ uid: match.uid, email: match.email }, productId);
      setGrantEmail('');
      setMessage(`${match.email} can now read this e-book.`);
      await reload();
    }, 'Could not grant access.');
  };

  return (
    <div className="space-y-5 border-t border-[#ECE8DF] pt-6">
      <div className="space-y-0.5">
        <h3 className="font-serif text-xl font-semibold text-[#161615]">Digital Edition (Flipbook E-book)</h3>
        <p className="text-xs text-[#6B665D] leading-relaxed">
          Upload the book&apos;s PDF and readers who buy it can read it online as a page-turning
          flipbook. The PDF is converted to page images in this browser and is never uploaded or
          stored, so it can&apos;t be downloaded from the site. Keep your own copy of the PDF.
          Changes here save straight away and don&apos;t need &ldquo;Update Book&rdquo;.
        </p>
      </div>

      {loading ? (
        <p className="text-xs text-[#6B665D] inline-flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading…
        </p>
      ) : (
        <>
          {/* Pages */}
          <div className="rounded-lg border border-[#E5E1D8] bg-[#FAFAF8] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-[#161615]">
                {pageCount > 0 ? (
                  <>
                    <strong>{pageCount}</strong> pages uploaded
                    {settings?.updatedAt && (
                      <span className="text-[#6B665D]">
                        {' '}
                        · updated {new Date(settings.updatedAt).toLocaleDateString()}
                      </span>
                    )}
                  </>
                ) : (
                  'No PDF uploaded yet.'
                )}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={handleFile}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg cursor-pointer"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  {pageCount > 0 ? 'Replace PDF' : 'Upload PDF'}
                </button>
                {pageCount > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setPreviewOpen(true)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#D8D3C8] bg-white hover:bg-[#F3F1EC] disabled:opacity-50 rounded-lg cursor-pointer"
                  >
                    <BookOpenText className="w-3.5 h-3.5" />
                    Preview flipbook
                  </button>
                )}
                {pageCount > 0 &&
                  (confirmDelete ? (
                    <span className="inline-flex items-center gap-2 text-xs">
                      <span className="text-[#9F3120]">Delete all pages?</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            await deleteEbook(productId);
                            setConfirmDelete(false);
                            setMessage('The e-book pages were deleted.');
                            await reload();
                          }, 'Could not delete the e-book.')
                        }
                        className="px-2.5 py-1.5 font-medium bg-[#B83B28] text-white rounded-md cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="px-2.5 py-1.5 border border-[#D8D3C8] rounded-md cursor-pointer"
                      >
                        Keep
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDelete(true)}
                      aria-label="Delete e-book pages"
                      className="w-8 h-8 rounded-lg border border-[#D8D3C8] bg-white text-[#736E65] hover:text-[#B83B28] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  ))}
              </div>
            </div>

            {progress && (
              <div className="space-y-1.5">
                <div className="h-2 rounded-full bg-[#ECE8DF] overflow-hidden">
                  <div
                    className="h-full bg-[#B83B28] transition-all"
                    style={{
                      width: progress.total ? `${(progress.done / progress.total) * 100}%` : '3%',
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-[#6B665D]">
                  <span>
                    {progress.total
                      ? `Converting and uploading page ${progress.done} of ${progress.total}…`
                      : 'Reading the PDF…'}{' '}
                    Keep this form and tab open until it finishes.
                  </span>
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    className="inline-flex items-center gap-1 text-[#9F3120] cursor-pointer"
                  >
                    <X className="w-3 h-3" /> Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sale settings */}
          <div className="rounded-lg border border-[#E5E1D8] p-4 space-y-4">
            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={Boolean(settings?.enabled)}
                disabled={busy || pageCount < 1}
                onChange={(e) => void saveSale(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-[#B83B28]"
              />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium text-[#161615]">
                  Sell the digital edition
                </span>
                <span className="block text-xs text-[#6B665D]">
                  {pageCount < 1
                    ? 'Upload the PDF first.'
                    : settings?.enabled
                      ? 'On: the “Buy e-book” button shows on the book page.'
                      : 'Off: nobody can buy the e-book. Readers who already own it can still read it.'}
                </span>
              </span>
            </label>

            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <label htmlFor={`ebook-price-${productId}`} className="block text-xs font-medium text-[#45423D]">
                  E-book price
                </label>
                <input
                  id={`ebook-price-${productId}`}
                  type="number"
                  min="0"
                  step="0.01"
                  value={priceStr}
                  onChange={(e) => setPriceStr(e.target.value)}
                  onKeyDown={(e) => {
                    // This sits inside the book form; Enter must not save the whole book
                    if (e.key === 'Enter') e.preventDefault();
                  }}
                  placeholder="9.99"
                  className="w-32 px-3 py-2 text-sm bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor={`ebook-currency-${productId}`} className="block text-xs font-medium text-[#45423D]">
                  Currency
                </label>
                <select
                  id={`ebook-currency-${productId}`}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as EbookCurrency)}
                  className="px-3 py-2 text-sm bg-white border border-[#D8D3C8] rounded-md"
                >
                  {EBOOK_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveSale(Boolean(settings?.enabled))}
                className="px-3.5 py-2 text-xs font-medium border border-[#D8D3C8] bg-white hover:bg-[#F3F1EC] disabled:opacity-50 rounded-lg cursor-pointer"
              >
                Save price
              </button>
            </div>
          </div>

          {/* Access */}
          <div className="rounded-lg border border-[#E5E1D8] p-4 space-y-3">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-[#161615]">Readers with access</p>
              <p className="text-xs text-[#6B665D]">
                Online checkout isn&apos;t connected yet. When a reader pays you another way, give
                them access here by the email they sign in with.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="email"
                value={grantEmail}
                onChange={(e) => setGrantEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleGrant(e);
                }}
                placeholder="reader@example.com"
                aria-label="Reader email"
                className="flex-1 min-w-[200px] px-3 py-2 text-sm bg-white border border-[#D8D3C8] rounded-md focus:outline-none focus:ring-2 focus:ring-[#161615]"
              />
              <button
                type="button"
                disabled={busy || !grantEmail.trim()}
                onClick={handleGrant}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Give access
              </button>
            </div>
            {grants.length === 0 ? (
              <p className="text-xs text-[#6B665D]">Nobody has access yet.</p>
            ) : (
              <ul className="divide-y divide-[#ECE8DF] text-sm">
                {grants.map((g) => (
                  <li key={g.uid} className="py-2 flex items-center justify-between gap-3">
                    <span className="font-mono text-xs truncate">{g.email}</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          await revokeEbookAccess(g.uid, productId);
                          setMessage(`Removed access for ${g.email}.`);
                          await reload();
                        }, 'Could not remove access.')
                      }
                      className="text-xs text-[#9F3120] hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      {message && (
        <p className="p-3 rounded-lg bg-[#EDF6F0] border border-[#C2E0CE] text-xs text-[#1E6B47]">{message}</p>
      )}
      {error && (
        <p role="alert" className="p-3 rounded-lg bg-[#FDF2F0] border border-[#EBC5BE] text-xs text-[#9F3120]">
          {error}
        </p>
      )}

      {previewOpen && settings && pageCount > 0 && (
        <Suspense fallback={null}>
          <FlipbookReader
            productId={productId}
            title={productTitle}
            pageCount={pageCount}
            pageAspect={
              settings.pageWidth && settings.pageHeight
                ? settings.pageWidth / settings.pageHeight
                : 0.7
            }
            watermarkText={currentUser?.email || 'admin preview'}
            onClose={() => setPreviewOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
