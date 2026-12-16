import React from 'react';
import { ArrowLeft, Calendar, Edit3, EyeOff, FileText } from 'lucide-react';
import { AppView, StorefrontSettings } from '../types/store';
import { MarkdownRenderer } from './MarkdownRenderer';

interface TermsPageProps {
  storefrontSettings: StorefrontSettings;
  isAdmin: boolean;
  onEditTermsInAdmin: () => void;
  onNavigate: (view: AppView) => void;
  onNavigatePath: (path: string) => void;
}

export const TermsPage: React.FC<TermsPageProps> = ({
  storefrontSettings,
  isAdmin,
  onEditTermsInAdmin,
  onNavigate,
  onNavigatePath,
}) => {
  const termsTitle = storefrontSettings.termsTitle.trim() || 'Terms & Conditions';
  const isDisabledForPublic = !storefrontSettings.termsEnabled && !isAdmin;

  if (isDisabledForPublic) {
    return (
      <main className="max-w-[960px] mx-auto px-3.5 sm:px-8 py-12 sm:py-16">
        <div className="bg-white border border-[#E5E1D8] rounded-xl p-8 sm:p-10 text-center space-y-4">
          <FileText className="w-7 h-7 text-[#8A8479] mx-auto" strokeWidth={1.5} />
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#161615]">
            Terms &amp; Conditions Unavailable
          </h1>
          <p className="text-sm text-[#5A5751] max-w-md mx-auto leading-relaxed">
            The public Terms &amp; Conditions page is currently offline while our editorial team updates this document.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#7A3222] text-white rounded-lg transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return Home</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[960px] mx-auto px-3.5 sm:px-8 py-8 sm:py-12 space-y-8 sm:space-y-10">
      {/* Page Header */}
      <div className="border-b border-[#E5E1D8] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-mono text-[#736E65]">h1publishing.com/terms</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#161615] tracking-tight">
            {termsTitle}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-mono text-[#6B665D] tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#B83B28]" />
              <span>Effective {storefrontSettings.termsUpdatedDate || '2026-12-15'}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>Version {storefrontSettings.termsVersion || 1}.0</span>
            {!storefrontSettings.termsEnabled && isAdmin && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#9F3120] font-sans font-medium">
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Hidden from public visitors</span>
                </span>
              </>
            )}
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={onEditTermsInAdmin}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
            <span>Edit Terms in Admin</span>
          </button>
        )}
      </div>

      {/* Rendered Markdown Terms Document */}
      <article className="bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-10">
        <MarkdownRenderer
          content={storefrontSettings.termsContent}
          onNavigatePath={onNavigatePath}
        />
      </article>

      {/* Quiet Editorial Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-[#5A5751]">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex items-center gap-1.5 font-medium text-[#161615] hover:text-[#7A3222] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to h1 Publishing</span>
        </button>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => onNavigate('books')}
            className="hover:text-[#161615] transition-colors cursor-pointer"
          >
            Browse Books
          </button>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="hover:text-[#161615] transition-colors cursor-pointer"
          >
            Contact &amp; Authors
          </button>
        </div>
      </div>
    </main>
  );
};
