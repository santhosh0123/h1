const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/;
const DANGEROUS_SCHEME_RE = /^(javascript|data|vbscript|file|blob):/i;

export function sanitizeImageUrl(raw?: string, maxLen = 2000): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return '';
  if (DANGEROUS_SCHEME_RE.test(trimmed) || /^mailto:/i.test(trimmed)) return '';
  if (trimmed.startsWith('//')) return '';

  if (trimmed.startsWith('plate://')) {
    return trimmed.slice(0, maxLen);
  }

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed.slice(0, maxLen);
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString().slice(0, maxLen);
      }
    } catch {
      return '';
    }
  }

  return '';
}

export function sanitizeExternalHttpUrl(raw?: string, maxLen = 600): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return '';
  if (DANGEROUS_SCHEME_RE.test(trimmed) || /^(mailto|tel):/i.test(trimmed)) return '';
  if (trimmed.startsWith('//')) return '';

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z0-9.-]+\.[a-z]{2,}(?:[/:?#]|$)/i.test(trimmed)
    ? `https://${trimmed}`
    : '';

  if (!candidate) return '';

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, maxLen);
    }
  } catch {
    return '';
  }

  return '';
}

export function sanitizeHrefTarget(
  raw?: string,
  options: {
    allowInternalPaths?: boolean;
    allowMailto?: boolean;
    maxLen?: number;
  } = {}
): { href: string; isInternal: boolean } | null {
  const { allowInternalPaths = true, allowMailto = true, maxLen = 600 } = options;
  const trimmed = (raw || '').trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return null;
  if (DANGEROUS_SCHEME_RE.test(trimmed) || /^tel:/i.test(trimmed)) return null;
  if (trimmed.startsWith('//')) return null;

  if (allowInternalPaths && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return { href: trimmed.slice(0, maxLen), isInternal: true };
  }

  if (allowMailto && /^mailto:/i.test(trimmed)) {
    const rest = trimmed.slice('mailto:'.length);
    const emailPart = rest.split('?')[0].trim();
    if (/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(emailPart)) {
      return { href: `mailto:${rest}`.slice(0, maxLen), isInternal: false };
    }
    return null;
  }

  const cleanHttp = sanitizeExternalHttpUrl(trimmed, maxLen);
  if (cleanHttp) {
    return { href: cleanHttp, isInternal: false };
  }

  return null;
}

export function sanitizeContactEmail(raw?: string): string {
  const trimmed = (raw || '').trim().slice(0, 160);
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed)) return '';
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(trimmed) ? trimmed : '';
}
