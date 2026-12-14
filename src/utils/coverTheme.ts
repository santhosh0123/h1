import { BookProduct } from '../types/store';

export interface CoverHeroPalette {
  glassBg: string;
  glassHoverBg: string;
  glassBorder: string;
  accentFill: string;
  accentHoverFill: string;
  accentBorder: string;
  accentText: string;
  scrimTint: string;
}

const DEFAULT_PALETTE: CoverHeroPalette = {
  glassBg: 'rgba(22, 22, 21, 0.46)',
  glassHoverBg: 'rgba(22, 22, 21, 0.68)',
  glassBorder: 'rgba(250, 248, 244, 0.28)',
  accentFill: 'rgba(250, 248, 244, 0.90)',
  accentHoverFill: 'rgba(255, 255, 255, 1)',
  accentBorder: 'rgba(255, 255, 255, 0.45)',
  accentText: '#161615',
  scrimTint: 'rgba(18, 17, 15, 0.78)',
};

const PALETTE_PRESETS: Record<string, CoverHeroPalette> = {
  architecture: {
    glassBg: 'rgba(26, 30, 28, 0.48)',
    glassHoverBg: 'rgba(26, 30, 28, 0.70)',
    glassBorder: 'rgba(232, 227, 217, 0.30)',
    accentFill: 'rgba(236, 231, 221, 0.90)',
    accentHoverFill: 'rgba(248, 245, 238, 1)',
    accentBorder: 'rgba(248, 245, 238, 0.50)',
    accentText: '#191C1A',
    scrimTint: 'rgba(20, 23, 21, 0.80)',
  },
  botanical: {
    glassBg: 'rgba(19, 39, 30, 0.50)',
    glassHoverBg: 'rgba(19, 39, 30, 0.74)',
    glassBorder: 'rgba(218, 172, 126, 0.36)',
    accentFill: 'rgba(218, 172, 126, 0.90)',
    accentHoverFill: 'rgba(230, 188, 145, 1)',
    accentBorder: 'rgba(235, 200, 165, 0.55)',
    accentText: '#16241C',
    scrimTint: 'rgba(14, 28, 21, 0.80)',
  },
  typography: {
    glassBg: 'rgba(20, 38, 62, 0.50)',
    glassHoverBg: 'rgba(20, 38, 62, 0.72)',
    glassBorder: 'rgba(233, 227, 213, 0.32)',
    accentFill: 'rgba(241, 235, 223, 0.92)',
    accentHoverFill: 'rgba(255, 252, 246, 1)',
    accentBorder: 'rgba(255, 255, 255, 0.50)',
    accentText: '#13243B',
    scrimTint: 'rgba(14, 26, 44, 0.82)',
  },
  coastal: {
    glassBg: 'rgba(34, 48, 60, 0.50)',
    glassHoverBg: 'rgba(34, 48, 60, 0.72)',
    glassBorder: 'rgba(225, 219, 208, 0.32)',
    accentFill: 'rgba(239, 233, 222, 0.90)',
    accentHoverFill: 'rgba(252, 248, 240, 1)',
    accentBorder: 'rgba(255, 255, 255, 0.50)',
    accentText: '#1E2C38',
    scrimTint: 'rgba(20, 30, 38, 0.80)',
  },
  essays: {
    glassBg: 'rgba(54, 40, 31, 0.50)',
    glassHoverBg: 'rgba(54, 40, 31, 0.74)',
    glassBorder: 'rgba(236, 222, 202, 0.32)',
    accentFill: 'rgba(244, 236, 224, 0.90)',
    accentHoverFill: 'rgba(255, 250, 244, 1)',
    accentBorder: 'rgba(255, 255, 255, 0.50)',
    accentText: '#2A1E17',
    scrimTint: 'rgba(34, 24, 18, 0.80)',
  },
  nocturne: {
    glassBg: 'rgba(18, 24, 42, 0.52)',
    glassHoverBg: 'rgba(18, 24, 42, 0.76)',
    glassBorder: 'rgba(210, 220, 240, 0.30)',
    accentFill: 'rgba(232, 238, 248, 0.90)',
    accentHoverFill: 'rgba(248, 250, 255, 1)',
    accentBorder: 'rgba(255, 255, 255, 0.50)',
    accentText: '#12182A',
    scrimTint: 'rgba(11, 16, 30, 0.82)',
  },
};

export function getBookCoverPalette(book: BookProduct): CoverHeroPalette {
  const cover = (book.images[0] || '').toLowerCase();
  const cat = book.category.toLowerCase();

  if (cover.includes('botanical') || cover.includes('alpine') || cat.includes('botanical')) {
    return PALETTE_PRESETS.botanical;
  }
  if (cover.includes('typography') || cover.includes('grid')) {
    return PALETTE_PRESETS.typography;
  }
  if (cover.includes('winter_observatory') || book.title.toLowerCase().includes('observatory')) {
    return PALETTE_PRESETS.nocturne;
  }
  if (cover.includes('coastal') || cover.includes('tidal') || cat.includes('fiction')) {
    return PALETTE_PRESETS.coastal;
  }
  if (cover.includes('letters_craft') || cover.includes('literary_essays') || cat.includes('essay')) {
    return PALETTE_PRESETS.essays;
  }
  if (cat.includes('architecture') || cat.includes('design')) {
    return PALETTE_PRESETS.architecture;
  }
  return DEFAULT_PALETTE;
}

/**
 * Samples an average rich shadow/accent color from a same-origin image element so
 * newly uploaded book covers automatically derive harmonizing glass tints.
 */
export function extractPaletteFromImageElement(
  img: HTMLImageElement
): CoverHeroPalette | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, 16, 16);
    const { data } = ctx.getImageData(0, 0, 16, 16);

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      rSum += data[i];
      gSum += data[i + 1];
      bSum += data[i + 2];
      count += 1;
    }
    if (count === 0) return null;

    // Darken sampled average to ensure high-contrast dark glass & scrim surfaces
    const r = Math.max(14, Math.min(72, Math.round((rSum / count) * 0.42)));
    const g = Math.max(14, Math.min(72, Math.round((gSum / count) * 0.42)));
    const b = Math.max(14, Math.min(72, Math.round((bSum / count) * 0.42)));

    // Warm light surface for primary editorial button derived from image tint
    const lr = Math.min(252, Math.round(224 + (rSum / count) * 0.11));
    const lg = Math.min(250, Math.round(220 + (gSum / count) * 0.11));
    const lb = Math.min(246, Math.round(212 + (bSum / count) * 0.11));

    return {
      glassBg: `rgba(${r}, ${g}, ${b}, 0.52)`,
      glassHoverBg: `rgba(${r}, ${g}, ${b}, 0.74)`,
      glassBorder: `rgba(${lr}, ${lg}, ${lb}, 0.34)`,
      accentFill: `rgba(${lr}, ${lg}, ${lb}, 0.92)`,
      accentHoverFill: '#FFFFFF',
      accentBorder: 'rgba(255, 255, 255, 0.50)',
      accentText: `rgb(${Math.max(14, r - 4)}, ${Math.max(14, g - 4)}, ${Math.max(14, b - 4)})`,
      scrimTint: `rgba(${Math.max(10, r - 6)}, ${Math.max(10, g - 6)}, ${Math.max(10, b - 6)}, 0.80)`,
    };
  } catch {
    return null;
  }
}
