import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { sanitizeImageUrl } from '../utils/urlSanitizer';

interface BookImageProps {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
}

function safeDecode(segment: string, fallback: string): string {
  try {
    return decodeURIComponent(segment || fallback);
  } catch {
    return fallback;
  }
}

function parsePlateUri(uri: string) {
  // Format: plate://<kind>/<title>/<subtitle>/<hexOrPages>
  const parts = uri.replace('plate://', '').split('/');
  const kind = parts[0] || 'cover';
  const title = safeDecode(parts[1], 'h1 Monograph');
  const subtitle = safeDecode(parts[2], 'h1 Publishing');
  const extra = safeDecode(parts[3], '240');
  const rawHex = (parts[3] || '1F2421').replace(/[^0-9a-fA-F]/g, '');
  const hex = `#${rawHex.length === 6 ? rawHex : '1F2421'}`;
  return { kind, title, subtitle, hex, extra };
}

export const BookImage: React.FC<BookImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  priority = false,
}) => {
  // Remember which address failed, so a corrected image gets a fresh attempt
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const safeSrc = sanitizeImageUrl(src);

  if (safeSrc.startsWith('plate://')) {
    const { kind, title, subtitle, hex, extra } = parsePlateUri(safeSrc);

    if (kind === 'spread') {
      return (
        <div
          className={`relative flex items-center justify-center bg-[#EFECE5] p-6 select-none overflow-hidden ${className}`}
          aria-label={alt}
        >
          <div className="w-full h-full max-h-[92%] bg-[#FCFBF7] border border-[#DDD7CB] shadow-sm grid grid-cols-2 rounded-xs overflow-hidden">
            <div className="p-5 sm:p-7 border-r border-[#E6E0D4] flex flex-col justify-between bg-[#FAF8F2]">
              <span className="text-[10px] font-mono tracking-widest uppercase text-[#7A756B]">
                h1 Publishing · Plate I
              </span>
              <div className="my-auto space-y-2">
                <div className="w-10 h-px bg-[#B83B28]" />
                <p className="font-serif text-base sm:text-lg leading-snug text-[#161615] font-medium">
                  {title}
                </p>
                <p className="text-xs text-[#6B665D]">{subtitle}</p>
              </div>
              <span className="text-[10px] font-mono text-[#8A8479] tabular-nums">iv</span>
            </div>
            <div className="p-5 sm:p-7 flex flex-col justify-between bg-[#FCFBF7]">
              <span className="text-[10px] font-mono tracking-widest uppercase text-[#7A756B] text-right">
                Archival Edition
              </span>
              <div className="my-auto space-y-2.5">
                <div
                  className="w-full aspect-[4/3] rounded-xs border border-[#E6E0D4] flex items-center justify-center"
                  style={{ backgroundColor: hex }}
                >
                  <svg viewBox="0 0 80 60" className="w-16 h-12 text-[#FAF8F2]/80" fill="none" stroke="currentColor" strokeWidth="1.2">
                    <rect x="10" y="10" width="60" height="40" />
                    <line x1="10" y1="24" x2="70" y2="24" />
                    <line x1="34" y1="10" x2="34" y2="50" />
                    <circle cx="52" cy="37" r="7" />
                  </svg>
                </div>
                <p className="text-[11px] leading-relaxed text-[#5A5751]">
                  Printed on 120gsm uncoated archival cotton paper with Smyth-sewn lay-flat signatures.
                </p>
              </div>
              <span className="text-[10px] font-mono text-[#8A8479] text-right tabular-nums">12</span>
            </div>
          </div>
        </div>
      );
    }

    if (kind === 'colophon') {
      return (
        <div
          className={`relative flex items-center justify-center bg-[#F3F1EC] p-6 select-none overflow-hidden ${className}`}
          aria-label={alt}
        >
          <div className="w-full h-full border border-[#DFDBD0] bg-[#FAF8F4] p-6 sm:p-8 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#736E65]">
              <span>COLOPHON SPECIMEN</span>
              <span>h1 PRESS</span>
            </div>
            <div className="space-y-4 my-auto">
              <div className="h-px w-12 bg-[#161615]" />
              <h4 className="font-serif text-xl sm:text-2xl text-[#161615] leading-tight">
                {title}
              </h4>
              <dl className="grid grid-cols-2 gap-y-2 text-xs border-t border-[#E5E1D8] pt-3">
                <dt className="text-[#736E65]">ISBN</dt>
                <dd className="font-mono text-[#161615] tabular-nums">{subtitle}</dd>
                <dt className="text-[#736E65]">Extent</dt>
                <dd className="font-mono text-[#161615] tabular-nums">{extra} pages</dd>
                <dt className="text-[#736E65]">Paper</dt>
                <dd className="text-[#161615]">Munken Pure 120gsm</dd>
                <dt className="text-[#736E65]">Binding</dt>
                <dd className="text-[#161615]">Smyth-sewn linen</dd>
              </dl>
            </div>
            <p className="text-[11px] text-[#736E65]">
              Typeset in Fraunces &amp; Plus Jakarta Sans · h1publishing.com
            </p>
          </div>
        </div>
      );
    }

    // Default: bespoke clothbound hardcover rendering
    return (
      <div
        className={`relative flex items-center justify-center bg-[#EFECE5] p-6 select-none overflow-hidden ${className}`}
        aria-label={alt}
      >
        <div
          className="relative w-[70%] h-[88%] rounded-r-sm shadow-[8px_12px_24px_rgba(20,20,19,0.16)] flex flex-col justify-between p-5 sm:p-6 text-[#FAF8F4] border-l-4 border-black/25"
          style={{ backgroundColor: hex }}
        >
          <div className="flex items-center justify-between text-[10px] font-mono tracking-widest uppercase opacity-75">
            <span>h1 Publishing</span>
            <span>First Ed.</span>
          </div>
          <div className="my-auto space-y-3">
            <div className="w-8 h-px bg-[#FAF8F4]/50" />
            <p className="font-serif text-lg sm:text-xl leading-snug font-medium">
              {title}
            </p>
          </div>
          <div className="border-t border-white/15 pt-3 flex items-center justify-between text-xs opacity-90">
            <span className="truncate">{subtitle}</span>
            <span className="font-mono text-[10px] opacity-70">h1</span>
          </div>
        </div>
      </div>
    );
  }

  if (!safeSrc || failedSrc === safeSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F3F1EC] text-[#5A5751] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <BookOpen className="w-7 h-7 mb-2 text-[#8A8479]" strokeWidth={1.5} />
        <span className="font-serif text-sm text-[#161615] line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      onError={() => setFailedSrc(safeSrc)}
      className={className}
    />
  );
};
