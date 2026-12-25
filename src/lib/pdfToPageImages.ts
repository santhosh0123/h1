// Turns a PDF into one compressed image per page, entirely inside the admin's browser.
// The PDF itself is never uploaded or stored anywhere: only these page images are.
// Load this module with a dynamic import so pdf.js stays out of the storefront and SSR bundles.
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export const MAX_PDF_BYTES = 200 * 1024 * 1024;
export const MAX_EBOOK_PAGES = 2000;
// Firestore documents are capped at 1 MiB, and the rules allow 920k characters of base64
const MAX_PAGE_BYTES = 650 * 1024;
const MAX_PAGE_BASE64 = 900000;

export interface RenderedPdfPage {
  page: number;
  contentType: 'image/webp' | 'image/jpeg';
  dataBase64: string;
  byteSize: number;
  width: number;
  height: number;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function encodeCanvas(canvas: HTMLCanvasElement): Promise<Omit<RenderedPdfPage, 'page'> | null> {
  for (const type of ['image/webp', 'image/jpeg'] as const) {
    for (const quality of [0.85, 0.76, 0.66, 0.55, 0.45]) {
      const blob = await canvasToBlob(canvas, type, quality);
      // Safari falls back to PNG when it cannot write WebP; skip to JPEG then
      if (!blob || blob.type !== type) break;
      if (blob.size > MAX_PAGE_BYTES) continue;
      const dataBase64 = await blobToBase64(blob);
      if (dataBase64.length > MAX_PAGE_BASE64) continue;
      return {
        contentType: type,
        dataBase64,
        byteSize: blob.size,
        width: canvas.width,
        height: canvas.height,
      };
    }
  }
  return null;
}

/** Opens the PDF and checks its page count, so a bad file is caught before anything changes. */
export async function countPdfPages(file: File): Promise<number> {
  const doc = await openPdf(file);
  try {
    if (doc.numPages < 1) throw new Error('The PDF has no pages.');
    if (doc.numPages > MAX_EBOOK_PAGES) {
      throw new Error(`The PDF has ${doc.numPages} pages; the limit is ${MAX_EBOOK_PAGES}.`);
    }
    return doc.numPages;
  } finally {
    void doc.destroy();
  }
}

async function openPdf(file: File) {
  if (file.size <= 0 || file.size > MAX_PDF_BYTES) {
    throw new Error('The PDF must be under 200 MB.');
  }
  const data = new Uint8Array(await file.arrayBuffer());
  const head = String.fromCharCode(...data.subarray(0, 5));
  if (head !== '%PDF-') {
    throw new Error('That file is not a PDF.');
  }
  try {
    return await pdfjs.getDocument({
    data,
    cMapUrl: '/pdfjs/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: '/pdfjs/standard_fonts/',
    wasmUrl: '/pdfjs/wasm/',
    iccUrl: '/pdfjs/iccs/',
  }).promise;
  } catch (err) {
    if (err instanceof Error && err.name === 'PasswordException') {
      throw new Error('This PDF is password-protected. Remove the password and try again.');
    }
    throw new Error('This PDF could not be opened. It may be damaged.');
  }
}

/**
 * Renders every page of the PDF, calling onPage for each one in order. Pages are rendered so
 * their longer edge is about `targetLongEdge` pixels, which reads sharply on high-DPI screens.
 */
export async function renderPdfToPageImages(
  file: File,
  onPage: (page: RenderedPdfPage, total: number) => Promise<void>,
  options: { targetLongEdge?: number; signal?: AbortSignal } = {}
): Promise<number> {
  const targetLongEdge = options.targetLongEdge ?? 1800;
  const doc = await openPdf(file);
  try {
    const total = doc.numPages;
    if (total < 1) throw new Error('The PDF has no pages.');
    if (total > MAX_EBOOK_PAGES) {
      throw new Error(`The PDF has ${total} pages; the limit is ${MAX_EBOOK_PAGES}.`);
    }

    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      if (options.signal?.aborted) throw new Error('Upload cancelled.');
      const page = await doc.getPage(pageNumber);
      const base = page.getViewport({ scale: 1 });
      let longEdge = targetLongEdge;
      let encoded: Omit<RenderedPdfPage, 'page'> | null = null;

      // Very detailed pages may not fit at full size; step the resolution down until they do
      while (!encoded && longEdge >= 900) {
        const scale = longEdge / Math.max(base.width, base.height);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('This browser cannot draw PDF pages.');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        encoded = await encodeCanvas(canvas);
        canvas.width = 0;
        canvas.height = 0;
        longEdge = Math.round(longEdge * 0.8);
      }
      page.cleanup();

      if (!encoded) {
        throw new Error(`Page ${pageNumber} is too detailed to store. Try a smaller PDF.`);
      }
      await onPage({ page: pageNumber, ...encoded }, total);
    }
    return total;
  } finally {
    void doc.destroy();
  }
}
