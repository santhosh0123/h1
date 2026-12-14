import React from 'react';
import { Facebook, Globe, Instagram, Linkedin, Youtube } from 'lucide-react';
import { StorefrontSettings } from '../types/store';
import { getActiveSocialLinks, SocialPlatformId } from '../utils/socialLinks';

interface SocialLinksRowProps {
  settings?: StorefrontSettings;
  className?: string;
  itemClassName?: string;
  prefixLabel?: string;
  emptyFallback?: React.ReactNode;
}

function SocialIcon({ id }: { id: SocialPlatformId }) {
  switch (id) {
    case 'instagram':
      return <Instagram className="w-4 h-4 shrink-0" strokeWidth={1.75} />;
    case 'twitter':
      return (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case 'youtube':
      return <Youtube className="w-4 h-4 shrink-0" strokeWidth={1.75} />;
    case 'facebook':
      return <Facebook className="w-4 h-4 shrink-0" strokeWidth={1.75} />;
    case 'linkedin':
      return <Linkedin className="w-4 h-4 shrink-0" strokeWidth={1.75} />;
    default:
      return <Globe className="w-4 h-4 shrink-0" strokeWidth={1.75} />;
  }
}

export const SocialLinksRow: React.FC<SocialLinksRowProps> = ({
  settings,
  className = 'flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs text-[#5A5751]',
  itemClassName = 'inline-flex items-center gap-1.5 hover:text-[#161615] transition-colors',
  prefixLabel,
  emptyFallback = null,
}) => {
  const links = getActiveSocialLinks(settings);

  if (links.length === 0) {
    return <>{emptyFallback}</>;
  }

  return (
    <div className={className}>
      {prefixLabel && <span className="text-[#736E65] font-medium">{prefixLabel}</span>}
      {links.map((link) => (
        <a
          key={link.id}
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`h1 Publishing on ${link.label}`}
          className={itemClassName}
        >
          <SocialIcon id={link.id} />
          <span>{link.label}</span>
        </a>
      ))}
    </div>
  );
};
