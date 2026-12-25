import React from 'react';
import { sanitizeHrefTarget, sanitizeImageUrl } from '../utils/urlSanitizer';

export type MarkdownTone = 'light' | 'dark';
export type MarkdownVariant = 'default' | 'editorial';

interface MarkdownRendererProps {
  content: string;
  onNavigatePath?: (path: string) => void;
  className?: string;
  tone?: MarkdownTone;
  variant?: MarkdownVariant;
  preserveLineBreaks?: boolean;
}

interface InlineMarkdownProps {
  text: string;
  onNavigatePath?: (path: string) => void;
  tone?: MarkdownTone;
  allowLinks?: boolean;
}

interface RenderInlineOptions {
  onNavigatePath?: (path: string) => void;
  tone?: MarkdownTone;
  allowLinks?: boolean;
}

// Pasted text can carry lone CRs or Unicode line/paragraph separators, which regex `.` never matches
function splitMarkdownLines(text: string): string[] {
  return text.split(/\r\n|[\n\r\u2028\u2029]/);
}

export function stripBlockPrefixes(text: string): string {
  if (!text) return '';
  return splitMarkdownLines(text)
    .map((line) => line.trim())
    .filter((line) => line && !/^(-{3,}|\*{3,}|```.*)$/.test(line))
    .map((line) =>
      line
        .replace(/^#{1,6}\s+/, '')
        .replace(/^>\s?/, '')
        .replace(/^[-*]\s+/, '')
        .replace(/^\d+\.\s+/, '')
    )
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripMarkdownSyntax(text: string): string {
  if (!text) return '';
  const flattened = stripBlockPrefixes(text);
  return flattened
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*((?:[^*]|\*(?!\*))+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function renderInline(
  text: string,
  options: RenderInlineOptions = {}
): React.ReactNode[] {
  const { onNavigatePath, tone = 'light', allowLinks = true } = options;
  const tokens: React.ReactNode[] = [];
  // Matches: ![alt](url) | [label](url) | **bold** | *italic* | `code`
  const pattern =
    /(!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(([^)]+)\)|\*\*((?:[^*]|\*(?!\*))+)\*\*|\*([^*]+)\*|`([^`]+)`)/g;

  const strongClass =
    tone === 'dark'
      ? 'font-semibold text-[#FAF8F4]'
      : 'font-semibold text-[#161615]';
  const codeClass =
    tone === 'dark'
      ? 'font-mono text-[0.9em] bg-white/15 text-[#FAF8F4] px-1.5 py-0.5 rounded'
      : 'font-mono text-[0.9em] bg-[#EFECE5] text-[#161615] px-1.5 py-0.5 rounded';
  const linkClass =
    tone === 'dark'
      ? 'text-[#F6E9C0] font-medium underline underline-offset-4 hover:text-white transition-colors'
      : 'text-[#B83B28] font-medium underline underline-offset-4 hover:text-[#8E2B1C] transition-colors';

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }

    if (match[2] !== undefined && match[3] !== undefined) {
      const safeImgSrc = sanitizeImageUrl(match[3]);
      if (safeImgSrc && !safeImgSrc.startsWith('plate://')) {
        tokens.push(
          <img
            key={`img-${keyIdx++}`}
            src={safeImgSrc}
            alt={match[2] || 'Editorial illustration'}
            referrerPolicy="no-referrer"
            className="my-3 rounded-lg border border-[#E5E1D8] max-h-96 w-auto object-cover"
          />
        );
      }
    } else if (match[4] !== undefined && match[5] !== undefined) {
      const safeLink = allowLinks
        ? sanitizeHrefTarget(match[5], {
            allowInternalPaths: true,
            allowMailto: true,
          })
        : null;
      if (safeLink) {
        if (safeLink.isInternal && onNavigatePath) {
          tokens.push(
            <a
              key={`link-${keyIdx++}`}
              href={safeLink.href}
              onClick={(e) => {
                e.preventDefault();
                onNavigatePath(safeLink.href);
              }}
              className={linkClass}
            >
              {match[4]}
            </a>
          );
        } else {
          tokens.push(
            <a
              key={`link-${keyIdx++}`}
              href={safeLink.href}
              target={safeLink.isInternal ? undefined : '_blank'}
              rel={safeLink.isInternal ? undefined : 'noopener noreferrer'}
              className={linkClass}
            >
              {match[4]}
            </a>
          );
        }
      } else {
        tokens.push(match[4]);
      }
    } else if (match[6] !== undefined) {
      tokens.push(
        <strong key={`b-${keyIdx++}`} className={strongClass}>
          {match[6]}
        </strong>
      );
    } else if (match[7] !== undefined) {
      tokens.push(
        <em key={`i-${keyIdx++}`} className="italic">
          {match[7]}
        </em>
      );
    } else if (match[8] !== undefined) {
      tokens.push(
        <code key={`c-${keyIdx++}`} className={codeClass}>
          {match[8]}
        </code>
      );
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

export const InlineMarkdown: React.FC<InlineMarkdownProps> = ({
  text,
  onNavigatePath,
  tone = 'light',
  allowLinks = true,
}) => {
  return <>{renderInline(text, { onNavigatePath, tone, allowLinks })}</>;
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  onNavigatePath,
  className = '',
  tone = 'light',
  variant = 'default',
  preserveLineBreaks = false,
}) => {
  const lines = splitMarkdownLines(content);
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let seenFirstParagraph = false;
  const headingColorClass = tone === 'dark' ? 'text-[#FAF8F4]' : 'text-[#161615]';
  const bodyTextClass =
    variant === 'editorial'
      ? tone === 'dark'
        ? 'text-base sm:text-lg leading-relaxed text-[#EAE5DB]'
        : 'text-base sm:text-lg leading-relaxed text-[#3E3B36]'
      : tone === 'dark'
      ? 'text-[15px] sm:text-base leading-relaxed text-[#EAE5DB]'
      : 'text-[15px] sm:text-base leading-relaxed text-[#35332E]';
  const listTextClass =
    tone === 'dark' ? 'text-[15px] text-[#EAE5DB]' : 'text-[15px] text-[#35332E]';

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // consume closing ```
      blocks.push(
        <pre
          key={`pre-${blocks.length}`}
          className="p-4 rounded-lg bg-[#161615] text-[#FAFAF8] font-mono text-xs overflow-x-auto"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${blocks.length}`} className="border-[#E5E1D8] my-6" />);
      i++;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const inline = renderInline(text, { onNavigatePath, tone });
      if (level === 1) {
        blocks.push(
          <h2
            key={`h-${blocks.length}`}
            className={`font-serif text-2xl sm:text-3xl font-semibold ${headingColorClass} leading-tight pt-2`}
          >
            {inline}
          </h2>
        );
      } else if (level === 2) {
        blocks.push(
          <h3
            key={`h-${blocks.length}`}
            className={`font-serif text-xl sm:text-2xl font-semibold ${headingColorClass} leading-snug pt-2`}
          >
            {inline}
          </h3>
        );
      } else {
        blocks.push(
          <h4
            key={`h-${blocks.length}`}
            className={`font-serif text-lg font-semibold ${headingColorClass} leading-snug pt-1`}
          >
            {inline}
          </h4>
        );
      }
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote
          key={`bq-${blocks.length}`}
          className={`border-l-2 border-[#B83B28] pl-4 py-1 italic font-serif text-base sm:text-lg ${
            tone === 'dark' ? 'text-[#EAE5DB]' : 'text-[#45423D]'
          }`}
        >
          {renderInline(quoteLines.join(' '), { onNavigatePath, tone })}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul
          key={`ul-${blocks.length}`}
          className={`list-disc pl-5 space-y-1.5 ${listTextClass}`}
        >
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item, { onNavigatePath, tone })}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol
          key={`ol-${blocks.length}`}
          className={`list-decimal pl-5 space-y-1.5 ${listTextClass}`}
        >
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item, { onNavigatePath, tone })}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Standalone image line
    const imgOnlyMatch = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(trimmed);
    if (imgOnlyMatch) {
      const safeImgSrc = sanitizeImageUrl(imgOnlyMatch[2]);
      if (safeImgSrc && !safeImgSrc.startsWith('plate://')) {
        blocks.push(
          <figure key={`fig-${blocks.length}`} className="my-4">
            <img
              src={safeImgSrc}
              alt={imgOnlyMatch[1] || 'Editorial image'}
              referrerPolicy="no-referrer"
              className="w-full max-h-[420px] object-cover rounded-xl border border-[#E5E1D8]"
            />
            {imgOnlyMatch[1] && (
              <figcaption className="mt-2 text-xs text-[#6B665D]">
                {imgOnlyMatch[1]}
              </figcaption>
            )}
          </figure>
        );
        i++;
        continue;
      }
    }

    // Standard paragraph (join consecutive non-special lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4}\s+|>\s?|[-*]\s+|\d+\.\s+|```|(-{3,}|\*{3,})$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    if (paraLines.length === 0) {
      // No block matched this line: render it as text so the loop always advances
      paraLines.push(trimmed);
      i++;
    }

    const applyDropCap = variant === 'editorial' && !seenFirstParagraph;
    seenFirstParagraph = true;
    const dropCapClass = applyDropCap
      ? 'first-letter:text-5xl first-letter:font-serif first-letter:font-semibold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-none first-letter:text-[#161615]'
      : '';

    blocks.push(
      <p
        key={`p-${blocks.length}`}
        className={`${bodyTextClass} ${dropCapClass}`}
      >
        {preserveLineBreaks
          ? paraLines.map((line, lineIdx) => (
              <React.Fragment key={lineIdx}>
                {lineIdx > 0 && <br />}
                {renderInline(line, { onNavigatePath, tone })}
              </React.Fragment>
            ))
          : renderInline(paraLines.join(' '), { onNavigatePath, tone })}
      </p>
    );
  }

  return <div className={`space-y-4 ${className}`}>{blocks}</div>;
};
