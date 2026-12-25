import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { BookOpenText, Check, LogOut, ShieldCheck, User as UserIcon } from 'lucide-react';
import { updateUserAccountDetails } from '../services/firestoreService';
import { EbookAccessGrant, fetchMyEbookGrants } from '../services/ebookService';
import { AppView, BookProduct, getBookSlug, UserAccount } from '../types/store';
import { formatErrorMessage } from '../utils/errorMessage';

interface AccountPageProps {
  currentUser: User | null;
  userAccount: UserAccount | null;
  isAdmin: boolean;
  authLoading: boolean;
  onSignInGoogle: () => Promise<User | null>;
  onSignOut: () => Promise<void>;
  onAccountUpdated: (updated: UserAccount) => void;
  onNavigate: (view: AppView) => void;
  products: BookProduct[];
  onNavigatePath: (path: string) => void;
}

export const AccountPage: React.FC<AccountPageProps> = ({
  currentUser,
  userAccount,
  isAdmin,
  authLoading,
  onSignInGoogle,
  onSignOut,
  onAccountUpdated,
  onNavigate,
  products,
  onNavigatePath,
}) => {
  const [fullName, setFullName] = useState('');
  const [ebookGrants, setEbookGrants] = useState<EbookAccessGrant[]>([]);

  useEffect(() => {
    let cancelled = false;
    setEbookGrants([]);
    if (currentUser?.emailVerified) {
      fetchMyEbookGrants(currentUser.uid)
        .then((grants) => !cancelled && setEbookGrants(grants))
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const ownedEbooks = ebookGrants
    .map((g) => products.find((p) => p.id === g.productId))
    .filter((p): p is BookProduct => Boolean(p));
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');

  const [saving, setSaving] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (userAccount) {
      setFullName(userAccount.fullName);
      setPhone(userAccount.phone || '');
      setCity(userAccount.city || '');
    } else if (currentUser) {
      setFullName(currentUser.displayName || '');
    }
  }, [userAccount, currentUser]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !userAccount) return;
    setErrorMsg(null);
    setSavedNotice(null);

    if (fullName.trim().length < 1) {
      setErrorMsg('Full name is required.');
      return;
    }

    setSaving(true);
    try {
      await updateUserAccountDetails(currentUser.uid, {
        fullName,
        phone,
        city,
      });
      onAccountUpdated({
        ...userAccount,
        fullName: fullName.trim(),
        phone: phone.trim(),
        city: city.trim(),
      });
      setSavedNotice('Account details saved.');
    } catch (err) {
      setErrorMsg(formatErrorMessage(err, 'Unable to save account details.'));
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <main className="max-w-[1280px] mx-auto px-4 sm:px-8 py-16">
        <div className="max-w-md mx-auto bg-white border border-[#E5E1D8] rounded-xl p-8 text-center">
          <p className="text-sm text-[#6B665D]">Checking session...</p>
        </div>
      </main>
    );
  }

  const handleGoogleClick = async () => {
    if (signingIn) return;
    setErrorMsg(null);
    setSigningIn(true);
    try {
      await onSignInGoogle();
    } catch (err) {
      setErrorMsg(
        formatErrorMessage(
          err,
          'Sign-in could not be completed. Please allow popups and try again.'
        )
      );
    } finally {
      setSigningIn(false);
    }
  };

  if (!currentUser) {
    return (
      <main className="max-w-[1280px] mx-auto px-4 sm:px-8 py-16">
        <div className="max-w-md mx-auto bg-white border border-[#E5E1D8] rounded-xl p-8 space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#736E65]">Reader &amp; Press Sign-In</p>
            <h1 className="font-serif text-3xl font-semibold text-[#161615]">
              Sign in to h1 Publishing
            </h1>
            <p className="text-sm text-[#5A5751] leading-relaxed">
              Sign in with your Google account. Your full name and email address are automatically saved to your account profile.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FDF2F0] border border-[#EBC5BE] text-xs text-[#9F3120]"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleGoogleClick()}
            className="w-full py-3 px-4 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-60 text-white rounded-lg transition-colors cursor-pointer"
          >
            {signingIn ? 'Opening Google Sign-In...' : 'Continue with Google'}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[1280px] mx-auto px-3.5 sm:px-8 py-6 sm:py-12 space-y-8 sm:space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E1D8] pb-6">
        <div className="space-y-1">
          <p className="text-xs text-[#6B665D]">
            Signed in as{' '}
            <span className="font-mono text-[#161615]">
              {userAccount?.email || currentUser.email}
            </span>
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#161615]">
            {userAccount?.fullName || currentUser.displayName || 'Your Account'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#B83B28] hover:bg-[#9F3120] text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Open Admin Desk</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-[#D8D3C8] bg-white text-[#161615] rounded-lg hover:bg-[#F3F1EC] transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Reader Profile Form */}
      <section
        aria-label="Account Details"
        className="max-w-2xl bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-5"
      >
        <div className="flex items-center gap-2.5 border-b border-[#ECE8DF] pb-4">
          <UserIcon className="w-4 h-4 text-[#161615]" />
          <h2 className="font-serif text-xl font-semibold text-[#161615]">
            Account Profile
          </h2>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="acc-name" className="block text-xs font-medium text-[#45423D]">
              Full Name (from Google Account)
            </label>
            <input
              id="acc-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-email" className="block text-xs font-medium text-[#45423D]">
              Email Address (from Google Account)
            </label>
            <input
              id="acc-email"
              type="email"
              readOnly
              value={userAccount?.email || currentUser.email || ''}
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F3F1EC] text-[#5A5751] border border-[#E5E1D8] rounded-lg cursor-not-allowed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="acc-phone" className="block text-xs font-medium text-[#45423D]">
                Phone Number (optional)
              </label>
              <input
                id="acc-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 234 5678"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="acc-city" className="block text-xs font-medium text-[#45423D]">
                City (optional)
              </label>
              <input
                id="acc-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="London"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAF8] border border-[#D8D3C8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#161615]"
              />
            </div>
          </div>

          {savedNotice && (
            <div className="p-3 rounded-lg bg-[#EDF6F0] border border-[#C2E0CE] text-xs text-[#1E6B47] flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FDF2F0] border border-[#EBC5BE] text-xs text-[#9F3120]"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 text-sm font-medium bg-[#161615] hover:bg-[#B83B28] disabled:opacity-50 text-white rounded-lg transition-colors cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Account Details'}
          </button>
        </form>
      </section>

      {ownedEbooks.length > 0 && (
        <section
          aria-label="My e-books"
          className="max-w-2xl bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-8 space-y-4"
        >
          <div className="flex items-center gap-2.5 border-b border-[#ECE8DF] pb-4">
            <BookOpenText className="w-4 h-4 text-[#161615]" />
            <h2 className="font-serif text-xl font-semibold text-[#161615]">My e-books</h2>
          </div>
          <ul className="divide-y divide-[#ECE8DF]">
            {ownedEbooks.map((book) => (
              <li key={book.id} className="py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-serif font-semibold text-[#161615] truncate">{book.title}</p>
                  <p className="text-xs text-[#6B665D]">{book.author || 'h1 Editorial'}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigatePath(`/books/${getBookSlug(book)}`)}
                  className="shrink-0 px-4 py-2 text-xs font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors cursor-pointer"
                >
                  Go to book &amp; read
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
};
