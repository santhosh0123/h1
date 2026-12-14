import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Menu, User as UserIcon, X } from 'lucide-react';
import { AppView, UserAccount } from '../types/store';

interface NavbarProps {
  currentView: AppView;
  currentUser: User | null;
  userAccount: UserAccount | null;
  isAdmin: boolean;
  overlayHero?: boolean;
  onNavigate: (view: AppView) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  currentUser,
  userAccount,
  isAdmin,
  overlayHero = false,
  onNavigate,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const showAdmin = Boolean(currentUser && isAdmin);

  const navItems: {
    label: string;
    view: AppView;
    activeMatch?: AppView[];
  }[] = [
    { label: 'Home', view: 'home', activeMatch: ['home'] },
    { label: 'Books', view: 'books', activeMatch: ['books', 'product'] },
    { label: 'News', view: 'news', activeMatch: ['news'] },
    ...(showAdmin
      ? [{ label: 'Admin', view: 'admin' as AppView, activeMatch: ['admin' as AppView] }]
      : []),
  ];

  const handleNavClick = (item: (typeof navItems)[number]) => {
    setMobileMenuOpen(false);
    onNavigate(item.view);
  };

  const displayName =
    userAccount?.fullName || currentUser?.displayName || currentUser?.email || 'Account';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const isTransparentHeroMode = overlayHero && !scrolled;
  const isDarkSurface = overlayHero;

  const headerClass = overlayHero
    ? isTransparentHeroMode
      ? 'fixed top-0 left-0 right-0 z-40 bg-transparent border-b border-white/15 text-[#FAFAF8] transition-colors duration-300'
      : 'fixed top-0 left-0 right-0 z-40 bg-[#141413]/80 backdrop-blur-md border-b border-white/15 text-[#FAFAF8] transition-colors duration-300'
    : 'sticky top-0 z-40 bg-[#FAFAF8]/95 backdrop-blur-md border-b border-[#E5E1D8] text-[#161615] transition-colors duration-300';

  return (
    <header className={headerClass}>
      <div className="max-w-[1360px] mx-auto px-4 sm:px-8 h-16 sm:h-20 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Publisher Logo & Single-Line Wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigate('home');
          }}
          className={`inline-flex items-center gap-2.5 font-serif text-lg sm:text-xl font-semibold tracking-tight whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 rounded-xs ${
            isDarkSurface
              ? 'text-[#FAFAF8] focus-visible:ring-white'
              : 'text-[#161615] focus-visible:ring-[#161615]'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
            className="w-5 h-5 shrink-0 opacity-90"
          >
            <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v16H6.5A2.5 2.5 0 0 0 4 21.5V5.5Z" />
            <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v16h5.5A2.5 2.5 0 0 1 20 21.5V5.5Z" />
          </svg>
          <span>h1 Publishing</span>
        </button>

        {/* Zone 2: Minimal Single-Line Navigation Links */}
        <nav
          aria-label="Primary"
          className={`hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium ${
            isDarkSurface ? 'text-[#E8E3D9]' : 'text-[#5A5751]'
          }`}
        >
          {navItems.map((item) => {
            const isActive = item.activeMatch?.includes(currentView) ?? false;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item)}
                className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 rounded-xs ${
                  isDarkSurface
                    ? isActive
                      ? 'border-white text-white focus-visible:ring-white'
                      : 'border-transparent hover:text-white hover:border-white/50 focus-visible:ring-white'
                    : isActive
                    ? 'border-[#161615] text-[#161615] focus-visible:ring-[#161615]'
                    : 'border-transparent hover:text-[#161615] hover:border-[#C9C3B8] focus-visible:ring-[#161615]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Icon-only Account Profile Button + Mobile Menu Toggle */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {currentUser ? (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('account');
              }}
              aria-label={`Open account for ${displayName}`}
              title={displayName}
              className={`w-10 h-10 rounded-full overflow-hidden border transition-all flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                isDarkSurface
                  ? currentView === 'account'
                    ? 'border-white ring-2 ring-white/40 bg-white/20 text-white focus-visible:ring-white'
                    : 'border-white/30 hover:border-white bg-black/30 backdrop-blur-md text-white focus-visible:ring-white'
                  : currentView === 'account'
                  ? 'border-[#161615] ring-2 ring-[#161615]/20 bg-[#EFECE5] text-[#161615] focus-visible:ring-[#161615]'
                  : 'border-[#D8D3C8] hover:border-[#161615] bg-[#EFECE5] text-[#161615] focus-visible:ring-[#161615]'
              }`}
            >
              {currentUser.photoURL && !avatarFailed ? (
                <img
                  src={currentUser.photoURL}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xs font-semibold tracking-tight">
                  {initials || 'h1'}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('account');
              }}
              aria-label="Account"
              title="Account"
              className={`w-10 h-10 rounded-full border transition-all flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                isDarkSurface
                  ? currentView === 'account'
                    ? 'bg-white/25 border-white text-white focus-visible:ring-white'
                    : 'bg-black/25 backdrop-blur-md border-white/30 text-white hover:bg-white/20 hover:border-white focus-visible:ring-white'
                  : currentView === 'account'
                  ? 'bg-[#EFECE5] border-[#161615] text-[#161615] focus-visible:ring-[#161615]'
                  : 'bg-white border-[#D8D3C8] text-[#161615] hover:bg-[#F3F1EC] hover:border-[#161615] focus-visible:ring-[#161615]'
              }`}
            >
              <UserIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className={`md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border transition-colors shrink-0 cursor-pointer ${
              isDarkSurface
                ? 'border-white/25 bg-black/30 backdrop-blur-md text-white hover:bg-white/15'
                : 'border-[#E5E1D8] bg-white text-[#161615] hover:bg-[#F3F1EC]'
            }`}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile Navigation"
          className={`md:hidden border-t px-4 py-3 flex flex-col gap-1 ${
            isDarkSurface
              ? 'border-white/15 bg-[#141413]/92 backdrop-blur-lg text-[#FAFAF8]'
              : 'border-[#E5E1D8] bg-[#FAFAF8] text-[#161615]'
          }`}
        >
          {navItems.map((item) => {
            const isActive = item.activeMatch?.includes(currentView) ?? false;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item)}
                className={`text-left px-3.5 min-h-[44px] text-sm font-medium rounded-lg transition-colors whitespace-nowrap flex items-center justify-between cursor-pointer ${
                  isDarkSurface
                    ? isActive
                      ? 'bg-white/15 text-white'
                      : 'text-[#E8E3D9] hover:bg-white/10'
                    : isActive
                    ? 'bg-[#EFECE5] text-[#161615]'
                    : 'text-[#161615] hover:bg-[#F3F1EC]'
                }`}
              >
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
};
