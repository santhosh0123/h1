import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Check, LogOut, ShieldCheck } from 'lucide-react';
import { acceptUserTermsAndSyncProfile } from '../services/firestoreService';
import { StorefrontSettings, UserAccount } from '../types/store';
import { formatErrorMessage } from '../utils/errorMessage';
import { MarkdownRenderer } from './MarkdownRenderer';

interface TermsAcceptanceModalProps {
  open: boolean;
  user: User;
  userAccount: UserAccount | null;
  storefrontSettings: StorefrontSettings;
  onAccepted: (account: UserAccount) => void;
  onDeclineSignOut: () => Promise<void>;
}

export const TermsAcceptanceModal: React.FC<TermsAcceptanceModalProps> = ({
  open,
  user,
  userAccount,
  storefrontSettings,
  onAccepted,
  onDeclineSignOut,
}) => {
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setAgreed(false);
      setErrorMsg(null);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  const termsTitle = storefrontSettings.termsTitle.trim() || 'Terms & Conditions';
  const currentVersion = storefrontSettings.termsVersion || 1;
  const isReacceptance = Boolean(
    userAccount?.termsAccepted &&
      (userAccount.termsAcceptedVersion ?? 0) > 0 &&
      (userAccount.termsAcceptedVersion ?? 0) < currentVersion
  );

  const handleAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed || submitting || declining) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const updated = await acceptUserTermsAndSyncProfile(user, currentVersion);
      onAccepted(updated);
    } catch (err) {
      setErrorMsg(
        formatErrorMessage(
          err,
          'Could not save your acceptance right now. Please try again.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecline = async () => {
    if (submitting || declining) return;
    setErrorMsg(null);
    setDeclining(true);
    try {
      await onDeclineSignOut();
    } catch (err) {
      setErrorMsg(
        formatErrorMessage(err, 'Could not sign out right now. Please try again.')
      );
    } finally {
      setDeclining(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-6 bg-[#161615]/65 backdrop-blur-xs"
    >
      <form
        onSubmit={handleAccept}
        className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#FAFAF8] border border-[#E5E1D8] rounded-2xl shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 sm:px-7 sm:py-5 border-b border-[#E5E1D8] bg-[#F3F1EC] space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[#7A3222]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Reader Agreement Required</span>
            </span>
            <span className="text-[#6B665D] tabular-nums">
              v{currentVersion}.0 · {storefrontSettings.termsUpdatedDate || '2026-12-15'}
            </span>
          </div>

          <h2
            id="terms-modal-title"
            className="font-serif text-xl sm:text-2xl font-semibold text-[#161615] leading-snug"
          >
            {termsTitle}
          </h2>

          <p className="text-xs text-[#5A5751] leading-relaxed">
            Signed in as <span className="font-mono text-[#161615]">{user.email}</span>.{' '}
            {isReacceptance
              ? 'Our Terms & Conditions have been updated. Please review and accept the latest edition to continue.'
              : 'Please review and accept our Terms & Conditions to complete your reader sign-in.'}
          </p>
        </div>

        {/* Scrollable Terms Document */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6 bg-white">
          <MarkdownRenderer content={storefrontSettings.termsContent} />
        </div>

        {/* Consent Checkbox & Actions */}
        <div className="px-5 py-4 sm:px-7 sm:py-5 border-t border-[#E5E1D8] bg-[#FAF8F4] space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FDF2F0] border border-[#EBC5BE] text-xs text-[#9F3120]"
            >
              {errorMsg}
            </div>
          )}

          <label className="flex items-start gap-3 text-xs sm:text-sm text-[#161615] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#B83B28] shrink-0"
            />
            <span className="leading-snug">
              I have read and agree to the{' '}
              <span className="font-semibold">{termsTitle}</span> (Version{' '}
              {currentVersion}.0).
            </span>
          </label>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={submitting || declining}
              onClick={() => void handleDecline()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-medium border border-[#D8D3C8] bg-white hover:bg-[#F3F1EC] disabled:opacity-50 text-[#161615] rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{declining ? 'Signing Out...' : 'Decline & Sign Out'}</span>
            </button>

            <button
              type="submit"
              disabled={!agreed || submitting || declining}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-45 disabled:hover:bg-[#161615] text-white rounded-lg transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{submitting ? 'Confirming...' : 'Accept & Continue'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
