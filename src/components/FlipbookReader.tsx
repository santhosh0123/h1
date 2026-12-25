import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { EbookPageImage, fetchEbookPage } from '../services/ebookService';

interface FlipbookReaderProps {
  productId: string;
  title: string;
  pageCount: number;
  /** Page width divided by height, from the first page. */
  pageAspect: number;
  /** Drawn into every page so screenshots can be traced back to the account. */
  watermarkText: string;
  onClose: () => void;
  /** Where pages come from; defaults to the access-checked Firestore page documents. */
  loadPage?: (productId: string, page: number) => Promise<EbookPageImage>;
}

type CachedPage = HTMLImageElement | 'error';

type Flip =
  | { mode: 'spread'; dir: 'next' | 'prev'; from: number; to: number }
  | { mode: 'single'; dir: 'next' | 'prev'; from: number; to: number };

const FLIP_SECONDS = 0.75;
const FLIP_EASE: [number, number, number, number] = [0.645, 0.045, 0.355, 1];
const SPREAD_MIN_WIDTH = 900;

function base64ToBlob(base64: string, type: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type });
}

function loadImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      // The decoded image stays usable for drawing after its address is revoked
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Page image could not be decoded.'));
    };
    img.src = url;
  });
}

/** Draws a page with the reader's watermark into a canvas, so there is no image file to save. */
const PageCanvas: React.FC<{ img: HTMLImageElement; watermark: string; page: number }> = ({
  img,
  watermark,
  page,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, w, h);

    const fontSize = Math.max(14, Math.round(w / 30));
    ctx.save();
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = '#000000';
    ctx.font = `600 ${fontSize}px system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 6);
    const label = `${watermark}  ·  h1 Publishing`;
    const step = ctx.measureText(label).width + fontSize * 3;
    const diag = Math.hypot(w, h);
    for (let y = -diag / 2; y < diag / 2; y += fontSize * 6) {
      const shift = (Math.round(y / (fontSize * 6)) % 2) * (step / 2);
      for (let x = -diag / 2 - step; x < diag / 2; x += step) {
        ctx.fillText(label, x + shift, y);
      }
    }
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#3a3733';
    ctx.font = `${Math.max(10, Math.round(w / 70))}px system-ui, sans-serif`;
    ctx.textBaseline = 'bottom';
    ctx.fillText(`Licensed to ${watermark} — page ${page}`, w * 0.04, h - h * 0.012);
    ctx.restore();
  }, [img, watermark, page]);

  return (
    <canvas
      ref={ref}
      aria-label={`Page ${page}`}
      role="img"
      className="block w-full h-full pointer-events-none"
    />
  );
};

const PageFace: React.FC<{
  page: number | null;
  cache: Map<number, CachedPage>;
  watermark: string;
  side: 'left' | 'right' | 'single';
}> = ({ page, cache, watermark, side }) => {
  if (page === null) return null;
  const entry = cache.get(page);
  const gutter =
    side === 'left'
      ? 'linear-gradient(to left, rgba(0,0,0,0.18), rgba(0,0,0,0) 8%)'
      : side === 'right'
        ? 'linear-gradient(to right, rgba(0,0,0,0.18), rgba(0,0,0,0) 8%)'
        : 'none';
  return (
    <div className="absolute inset-0 bg-[#FBFAF7] overflow-hidden">
      {entry && entry !== 'error' && <PageCanvas img={entry} watermark={watermark} page={page} />}
      {!entry && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-[#B5AFA4] animate-spin" />
        </div>
      )}
      {entry === 'error' && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-xs text-[#8A8479]">
          Page {page} could not be loaded.
        </div>
      )}
      <div className="absolute inset-0 pointer-events-none" style={{ background: gutter }} />
    </div>
  );
};

export const FlipbookReader: React.FC<FlipbookReaderProps> = ({
  productId,
  title,
  pageCount,
  pageAspect,
  watermarkText,
  onClose,
  loadPage = fetchEbookPage,
}) => {
  const reduceMotion = useReducedMotion();
  const [page, setPage] = useState(1);
  const [flip, setFlip] = useState<Flip | null>(null);
  const [cacheVersion, setCacheVersion] = useState(0);
  const cacheRef = useRef<Map<number, CachedPage>>(new Map());
  const inFlightRef = useRef<Set<number>>(new Set());
  const stageRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [hidden, setHidden] = useState(false);

  const aspect = pageAspect > 0.2 && pageAspect < 5 ? pageAspect : 0.7;
  const spreadMode = stage.w >= SPREAD_MIN_WIDTH && pageCount > 1;

  // Spread s shows pages 2s and 2s+1; the cover (page 1) sits alone on the right
  const spreadOf = (p: number) => Math.floor(p / 2);
  const leftOf = (s: number) => (s === 0 ? null : 2 * s <= pageCount ? 2 * s : null);
  const rightOf = (s: number) => (2 * s + 1 <= pageCount ? 2 * s + 1 : null);
  const lastSpread = spreadOf(pageCount);

  // Size the book to the largest that fits the stage
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStage({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pagesAcross = spreadMode ? 2 : 1;
  const pageH = Math.max(
    100,
    Math.min(stage.h - 24, ((stage.w - (spreadMode ? 120 : 24)) / pagesAcross) / aspect)
  );
  const pageW = pageH * aspect;

  const ensurePage = useCallback(
    async (p: number) => {
      if (p < 1 || p > pageCount) return;
      const cached = cacheRef.current.get(p);
      // Failed pages are tried again the next time they come into view
      if ((cached && cached !== 'error') || inFlightRef.current.has(p)) return;
      inFlightRef.current.add(p);
      try {
        const data = await loadPage(productId, p);
        const img = await loadImage(base64ToBlob(data.dataBase64, data.contentType));
        cacheRef.current.set(p, img);
      } catch {
        cacheRef.current.set(p, 'error');
      } finally {
        inFlightRef.current.delete(p);
        setCacheVersion((v) => v + 1);
      }
    },
    [pageCount, productId, loadPage]
  );

  // Load what is on screen and the pages either side; drop pages far away to save memory
  useEffect(() => {
    const ahead = [page, page + 1, page - 1, page + 2, page + 3, page - 2, page + 4, page - 3];
    ahead.forEach((p) => void ensurePage(p));
    for (const key of Array.from(cacheRef.current.keys())) {
      if (Math.abs(key - page) > 14) cacheRef.current.delete(key);
    }
  }, [page, ensurePage]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onVisibility = () => setHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('visibilitychange', onVisibility);
      cacheRef.current.clear();
    };
  }, []);

  const canNext = spreadMode ? spreadOf(page) < lastSpread : page < pageCount;
  const canPrev = spreadMode ? spreadOf(page) > 0 : page > 1;

  const goNext = useCallback(() => {
    if (flip || !canNext) return;
    if (spreadMode) {
      const from = spreadOf(page);
      if (reduceMotion) return setPage(2 * (from + 1));
      setFlip({ mode: 'spread', dir: 'next', from, to: from + 1 });
    } else {
      if (reduceMotion) return setPage(page + 1);
      setFlip({ mode: 'single', dir: 'next', from: page, to: page + 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flip, canNext, spreadMode, page, reduceMotion]);

  const goPrev = useCallback(() => {
    if (flip || !canPrev) return;
    if (spreadMode) {
      const from = spreadOf(page);
      const target = from - 1 === 0 ? 1 : 2 * (from - 1);
      if (reduceMotion) return setPage(target);
      setFlip({ mode: 'spread', dir: 'prev', from, to: from - 1 });
    } else {
      if (reduceMotion) return setPage(page - 1);
      setFlip({ mode: 'single', dir: 'prev', from: page, to: page - 1 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flip, canPrev, spreadMode, page, reduceMotion]);

  const flipRef = useRef<Flip | null>(null);
  flipRef.current = flip;
  const finishFlip = useCallback(() => {
    const current = flipRef.current;
    if (!current) return;
    setPage(current.mode === 'spread' ? (current.to === 0 ? 1 : 2 * current.to) : current.to);
    setFlip(null);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'Home') {
        setFlip(null);
        setPage(1);
      } else if (e.key === 'End') {
        setFlip(null);
        setPage(pageCount);
      }
      // Discourage the browser's print and save shortcuts while the book is open
      if ((e.ctrlKey || e.metaKey) && ['p', 's'].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goPrev, onClose, pageCount]);

  const onPointerDown = (e: React.PointerEvent) => {
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goNext();
      else goPrev();
      return;
    }
    // A tap on the left or right part of the book turns the page
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const rel = (e.clientX - rect.left) / rect.width;
    if (rel > 0.6) goNext();
    else if (rel < 0.4) goPrev();
  };

  const cache = cacheRef.current;
  void cacheVersion; // re-render when pages arrive

  // What sits underneath, and what the turning leaf shows
  const view = useMemo(() => {
    if (spreadMode) {
      const s = spreadOf(page);
      if (flip?.mode === 'spread') {
        if (flip.dir === 'next') {
          return {
            left: leftOf(flip.from),
            right: rightOf(flip.to),
            leaf: { front: rightOf(flip.from), back: leftOf(flip.to), side: 'right' as const },
            settleSpread: flip.to,
          };
        }
        return {
          left: leftOf(flip.to),
          right: rightOf(flip.from),
          leaf: { front: leftOf(flip.from), back: rightOf(flip.to), side: 'left' as const },
          settleSpread: flip.to,
        };
      }
      return { left: leftOf(s), right: rightOf(s), leaf: null, settleSpread: s };
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spreadMode, page, flip, pageCount]);

  // Centre the closed cover and the back page, like a real book lying on a desk
  let bookShift = 0;
  if (view) {
    const s = view.settleSpread;
    if (s === 0) bookShift = -pageW / 2;
    else if (rightOf(s) === null) bookShift = pageW / 2;
  }

  const flipTransition = { duration: FLIP_SECONDS, ease: FLIP_EASE };
  const pageLabel = spreadMode
    ? (() => {
        const s = spreadOf(page);
        const l = leftOf(s);
        const r = rightOf(s);
        return l && r ? `${l}–${r}` : String(l ?? r ?? 1);
      })()
    : String(page);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} — digital edition`}
      className="flipbook-protected fixed inset-0 z-[200] flex flex-col bg-[#1C1B19] text-white select-none"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
    >
      <header className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/10">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.14em] text-white/50">Digital edition</p>
          <h2 className="font-serif text-base sm:text-lg font-semibold truncate">{title}</h2>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-mono tabular-nums text-white/70">
            {pageLabel} / {pageCount}
          </span>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close reader"
            className="w-9 h-9 rounded-lg border border-white/15 hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div ref={stageRef} className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
        {hidden ? null : spreadMode && view ? (
          <motion.div
            className="relative"
            style={{ width: pageW * 2, height: pageH, perspective: pageW * 4 }}
            animate={{ x: bookShift }}
            transition={reduceMotion ? { duration: 0 } : flipTransition}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
          >
            {view.left !== null && (
              <div className="absolute top-0 left-0 h-full shadow-[0_20px_50px_rgba(0,0,0,0.45)]" style={{ width: pageW }}>
                <PageFace page={view.left} cache={cache} watermark={watermarkText} side="left" />
              </div>
            )}
            {view.right !== null && (
              <div className="absolute top-0 right-0 h-full shadow-[0_20px_50px_rgba(0,0,0,0.45)]" style={{ width: pageW }}>
                <PageFace page={view.right} cache={cache} watermark={watermarkText} side="right" />
              </div>
            )}
            {view.leaf && flip && (
              <motion.div
                key={`${flip.dir}-${flip.from}`}
                className="absolute top-0 h-full"
                style={{
                  width: pageW,
                  left: view.leaf.side === 'right' ? pageW : 0,
                  transformOrigin: view.leaf.side === 'right' ? 'left center' : 'right center',
                  transformStyle: 'preserve-3d',
                }}
                initial={{ rotateY: 0 }}
                animate={{ rotateY: view.leaf.side === 'right' ? -180 : 180 }}
                transition={flipTransition}
                onAnimationComplete={finishFlip}
              >
                <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
                  <PageFace page={view.leaf.front} cache={cache} watermark={watermarkText} side={view.leaf.side} />
                  <motion.div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        view.leaf.side === 'right'
                          ? 'linear-gradient(to left, rgba(0,0,0,0.35), rgba(0,0,0,0))'
                          : 'linear-gradient(to right, rgba(0,0,0,0.35), rgba(0,0,0,0))',
                    }}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 0.9, 0] }}
                    transition={flipTransition}
                  />
                </div>
                <div
                  className="absolute inset-0"
                  style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                >
                  <PageFace
                    page={view.leaf.back}
                    cache={cache}
                    watermark={watermarkText}
                    side={view.leaf.side === 'right' ? 'left' : 'right'}
                  />
                </div>
              </motion.div>
            )}
          </motion.div>
        ) : (
          <div
            className="relative shadow-[0_20px_50px_rgba(0,0,0,0.45)] overflow-hidden"
            style={{ width: pageW, height: pageH, perspective: pageW * 3 }}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
          >
            {flip?.mode === 'single' ? (
              <>
                <PageFace
                  page={flip.dir === 'next' ? flip.to : flip.from}
                  cache={cache}
                  watermark={watermarkText}
                  side="single"
                />
                <motion.div
                  key={`${flip.dir}-${flip.from}`}
                  className="absolute inset-0"
                  style={{ transformOrigin: 'left center', transformStyle: 'preserve-3d' }}
                  initial={{ rotateY: flip.dir === 'next' ? 0 : -180 }}
                  animate={{ rotateY: flip.dir === 'next' ? -180 : 0 }}
                  transition={flipTransition}
                  onAnimationComplete={finishFlip}
                >
                  <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
                    <PageFace
                      page={flip.dir === 'next' ? flip.from : flip.to}
                      cache={cache}
                      watermark={watermarkText}
                      side="single"
                    />
                  </div>
                  <div
                    className="absolute inset-0 bg-[#EFEBE3]"
                    style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                  />
                </motion.div>
              </>
            ) : (
              <PageFace page={page} cache={cache} watermark={watermarkText} side="single" />
            )}
          </div>
        )}

        <button
          type="button"
          onClick={goPrev}
          disabled={!canPrev || Boolean(flip)}
          aria-label="Previous page"
          className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 disabled:opacity-0 flex items-center justify-center cursor-pointer transition-opacity"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={goNext}
          disabled={!canNext || Boolean(flip)}
          aria-label="Next page"
          className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 disabled:opacity-0 flex items-center justify-center cursor-pointer transition-opacity"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      <footer className="px-4 sm:px-6 py-3 border-t border-white/10 flex items-center gap-4">
        <label className="sr-only" htmlFor="flipbook-page-slider">
          Go to page
        </label>
        <input
          id="flipbook-page-slider"
          type="range"
          min={1}
          max={pageCount}
          value={page}
          onChange={(e) => {
            setFlip(null);
            setPage(Number(e.target.value));
          }}
          className="flex-1 accent-[#B83B28]"
        />
        <p className="hidden sm:block text-[11px] text-white/45 whitespace-nowrap">
          Licensed to {watermarkText} · personal reading only
        </p>
      </footer>
    </div>
  );
};

export default FlipbookReader;
