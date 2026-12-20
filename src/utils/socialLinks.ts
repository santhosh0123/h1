import { StorefrontSettings } from '../types/store';
import { sanitizeExternalHttpUrl } from './urlSanitizer';

export type SocialPlatformId =
  | 'instagram'
  | 'twitter'
  | 'youtube'
  | 'facebook'
  | 'linkedin'
  | 'threads'
  | 'tiktok'
  | 'pinterest'
  | 'mastodon';

export interface ActiveSocialLink {
  id: SocialPlatformId;
  label: string;
  url: string;
}

export interface SocialPlatformDescriptor {
  id: SocialPlatformId;
  label: string;
  enabledKey: keyof Pick<
    StorefrontSettings,
    | 'instagramEnabled'
    | 'twitterEnabled'
    | 'youtubeEnabled'
    | 'facebookEnabled'
    | 'linkedinEnabled'
    | 'threadsEnabled'
    | 'tiktokEnabled'
    | 'pinterestEnabled'
    | 'mastodonEnabled'
  >;
  urlKey: keyof Pick<
    StorefrontSettings,
    | 'instagramUrl'
    | 'twitterUrl'
    | 'youtubeUrl'
    | 'facebookUrl'
    | 'linkedinUrl'
    | 'threadsUrl'
    | 'tiktokUrl'
    | 'pinterestUrl'
    | 'mastodonUrl'
  >;
  placeholder: string;
}

export const SOCIAL_PLATFORMS: SocialPlatformDescriptor[] = [
  {
    id: 'instagram',
    label: 'Instagram',
    enabledKey: 'instagramEnabled',
    urlKey: 'instagramUrl',
    placeholder: 'https://instagram.com/h1publishing',
  },
  {
    id: 'twitter',
    label: 'X / Twitter',
    enabledKey: 'twitterEnabled',
    urlKey: 'twitterUrl',
    placeholder: 'https://x.com/h1publishing',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    enabledKey: 'youtubeEnabled',
    urlKey: 'youtubeUrl',
    placeholder: 'https://youtube.com/@h1publishing',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    enabledKey: 'facebookEnabled',
    urlKey: 'facebookUrl',
    placeholder: 'https://facebook.com/h1publishing',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    enabledKey: 'linkedinEnabled',
    urlKey: 'linkedinUrl',
    placeholder: 'https://linkedin.com/company/h1publishing',
  },
  {
    id: 'threads',
    label: 'Threads',
    enabledKey: 'threadsEnabled',
    urlKey: 'threadsUrl',
    placeholder: 'https://threads.net/@h1publishing',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    enabledKey: 'tiktokEnabled',
    urlKey: 'tiktokUrl',
    placeholder: 'https://tiktok.com/@h1publishing',
  },
  {
    id: 'pinterest',
    label: 'Pinterest',
    enabledKey: 'pinterestEnabled',
    urlKey: 'pinterestUrl',
    placeholder: 'https://pinterest.com/h1publishing',
  },
  {
    id: 'mastodon',
    label: 'Mastodon',
    enabledKey: 'mastodonEnabled',
    urlKey: 'mastodonUrl',
    placeholder: 'https://mastodon.social/@h1publishing',
  },
];

export function getActiveSocialLinks(settings?: StorefrontSettings): ActiveSocialLink[] {
  if (!settings) return [];
  const active: ActiveSocialLink[] = [];
  for (const platform of SOCIAL_PLATFORMS) {
    const isEnabled = Boolean(settings[platform.enabledKey]);
    const cleanUrl = sanitizeExternalHttpUrl(String(settings[platform.urlKey] ?? ''), 600);
    if (isEnabled && cleanUrl) {
      active.push({
        id: platform.id,
        label: platform.label,
        url: cleanUrl,
      });
    }
  }
  return active;
}
