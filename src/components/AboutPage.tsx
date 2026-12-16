import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Layers,
  Mail,
  Users,
} from 'lucide-react';
import { AppView, StorefrontSettings } from '../types/store';
import { getActiveSocialLinks } from '../utils/socialLinks';
import { sanitizeContactEmail } from '../utils/urlSanitizer';
import { SocialLinksRow } from './SocialLinksRow';

interface AboutPageProps {
  storefrontSettings: StorefrontSettings;
  onNavigate: (view: AppView) => void;
}

const PRINCIPLES = [
  {
    icon: BookOpen,
    title: 'Built to Stay Open & Endure',
    detail:
      'Every h1 Publishing hardcover is bound with Smyth-sewn thread signatures so spreads open flat on a studio table without cracking the spine.',
  },
  {
    icon: Layers,
    title: 'Uncoated Archival Stock',
    detail:
      'We print exclusively on acid-free 120gsm Munken and cotton papers chosen for tactile warmth, deep shadow density, and long-term preservation.',
  },
  {
    icon: Compass,
    title: 'Global Bookseller Partnerships',
    detail:
      'Our monographs and literary essays are distributed through major international booksellers and independent literary shops worldwide.',
  },
];

export const AboutPage: React.FC<AboutPageProps> = ({
  storefrontSettings,
  onNavigate,
}) => {
  const displayEmail =
    sanitizeContactEmail(storefrontSettings.contactEmail) || 'press@h1publishing.com';
  const activeSocials = getActiveSocialLinks(storefrontSettings);

  return (
    <main className="flex-1">
      {/* Editorial Hero */}
      <section className="max-w-[1280px] mx-auto px-3.5 sm:px-8 pt-8 sm:pt-12 pb-10 border-b border-[#E5E1D8]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-mono text-[#736E65]">h1publishing.com/about</p>
            <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#161615] leading-[1.08] tracking-tight">
              An Independent Press for Architecture, Craft &amp; Quiet Letters
            </h1>
            <p className="text-base sm:text-lg text-[#45423D] leading-relaxed">
              Founded as an independent monograph house, h1 Publishing pairs measured editorial prose with physical bookmaking designed to outlast fleeting print cycles.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('books')}
                className="inline-flex items-center gap-2 px-5 h-11 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors cursor-pointer"
              >
                <span>Browse All Editions</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="inline-flex items-center gap-2 px-5 h-11 text-sm font-medium border border-[#D8D3C8] bg-white hover:bg-[#F3F1EC] text-[#161615] rounded-lg transition-colors cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>Authors &amp; Contact</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[16/11] w-full overflow-hidden rounded-xl border border-[#E5E1D8] bg-[#F3F1EC]">
              <img
                src="/src/assets/images/promo_autumn_press_1796549210498.jpg"
                alt="h1 Publishing linen-bound monographs stacked on a studio desk"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Press Story & Production Principles */}
      <section className="max-w-[1280px] mx-auto px-3.5 sm:px-8 py-10 sm:py-14 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-7 space-y-5 text-[15px] sm:text-base leading-relaxed text-[#45423D]">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#161615]">
              Our Editorial Practice
            </h2>
            <p>
              h1 Publishing releases a focused list of monographs, botanical field studies, critical essays, and coastal fiction each year. Rather than rushing seasonal titles to press, our editors spend months alongside architects, naturalists, and typographers calibrating plates, marginalia, and paper weights.
            </p>
            <p>
              Every volume carries a verifiable ISBN colophon and is archived with complete edition notes—making each monograph clear to reference across architectural libraries, studios, and independent literary bookshops.
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#E5E1D8] bg-[#F3F1EC]">
              <img
                src="/src/assets/images/promo_literary_essays_1796549210244.jpg"
                alt="Open architectural essay book spread showing crisp serif typography"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Three Craft Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
          {PRINCIPLES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white border border-[#E5E1D8] rounded-xl p-6 space-y-3"
              >
                <Icon className="w-5 h-5 text-[#B83B28]" strokeWidth={1.75} />
                <h3 className="font-serif text-xl font-semibold text-[#161615]">
                  {item.title}
                </h3>
                <p className="text-sm text-[#5A5751] leading-relaxed">
                  {item.detail}
                </p>
              </div>
            );
          })}
        </div>

        {/* Contact Information & Social Channels inside About Us */}
        <section
          aria-label="Contact Information"
          className="bg-[#F3F1EC] border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs uppercase tracking-[0.14em] text-[#736E65] font-medium">
                Contact h1 Publishing
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#161615]">
                Press, Rights &amp; Editorial Inquiries
              </h2>
              <p className="text-sm text-[#5A5751] leading-relaxed">
                For press review copies, foreign translation rights, archival stockist requests, or monograph proposals, write directly to our editorial desk or follow our dispatches.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href={`mailto:${displayEmail}`}
                className="inline-flex items-center gap-2 px-5 h-11 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors whitespace-nowrap"
              >
                <Mail className="w-4 h-4" />
                <span>{displayEmail}</span>
              </a>

              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="inline-flex items-center gap-2 px-4 h-11 text-sm font-medium bg-white border border-[#D8D3C8] hover:border-[#161615] text-[#161615] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Contact &amp; Authors Page</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {activeSocials.length > 0 && (
            <div className="pt-5 border-t border-[#E1DDD3]">
              <SocialLinksRow
                settings={storefrontSettings}
                prefixLabel="Follow the Press:"
                className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs sm:text-sm text-[#45423D]"
              />
            </div>
          )}
        </section>
      </section>
    </main>
  );
};
