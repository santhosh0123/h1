import React from 'react';
import { ArrowLeft, Calendar } from 'lucide-react';
import { AppView, StorefrontSettings } from '../types/store';
import { sanitizeContactEmail } from '../utils/urlSanitizer';
import { MarkdownRenderer } from './MarkdownRenderer';

export const PRIVACY_POLICY_UPDATED = '2026-12-25';

export function buildPrivacyPolicy(contactEmail: string): string {
  const email = sanitizeContactEmail(contactEmail) || 'press@h1publishing.com';
  return `## 1. Who we are

This policy explains what personal information **h1 Publishing** ("we") collects through h1publishing.com, why, and what you can do about it. Questions can be sent to [${email}](mailto:${email}).

## 2. What we collect

- **Account details.** When you sign in with Google we receive your name, email address, whether the email is verified, and a unique account ID. We store your name and email in your reader profile, together with any phone number or city you choose to add.
- **Terms acceptance.** We record whether you accepted our [Terms & Conditions](/terms), which version, and when.
- **Orders.** If you place an order on the site, we store the name, email, phone number, delivery address, the books ordered, and the order status.
- **Digital editions (e-books).** For each e-book you can read we store a record linking your account ID and email address to that book, when access was given, and how (for example after a purchase). We do not record which pages you read or for how long.
- **Usage data.** We use Google Tag Manager and Google Analytics to count page views and see which books are opened. These tools may set cookies and receive your IP address and browser details.

## 3. How we use it

- To sign you in and keep your reader profile.
- To deliver orders and to give you access to the digital editions you have bought.
- To show your email address as a watermark on every page of a digital edition you read. The watermark is visible only on your screen, but appears in any screenshot or copy of the page, so that unauthorised copies can be traced to the account they came from.
- To understand how the site is used and improve it.
- To prevent abuse, investigate breaches of our Terms, and meet legal obligations.

We do not sell your personal information.

## 4. Payments

Online payment for digital editions is not open yet; the "Buy e-book" button currently takes no payment and collects no card details. When checkout opens, payments will be handled by a third-party payment provider, which will be named in this policy before then. h1 Publishing will not see or store your full card number. We will keep a record of each purchase (book, price, date, and your account) to provide access, handle questions, and meet tax and accounting rules.

## 5. Where your information is kept

Account, order, and e-book access records are stored in Google Firebase (Cloud Firestore and Firebase Authentication). The website is hosted by Vercel. These providers process information on our behalf and may store it outside your country.

## 6. How long we keep it

We keep your profile and e-book access for as long as your account exists, so you can keep reading what you have bought. Order and purchase records may be kept longer where the law requires it. Ask us to delete your account at any time; note that deleting it also removes your access to digital editions.

## 7. Your choices and rights

You can view and edit your profile on the Account page. You can ask us for a copy of your information, to correct it, or to delete it by writing to [${email}](mailto:${email}). You can block or delete cookies in your browser settings.

## 8. Changes

We will update this page when our practices change, including before online payments open, and change the date at the top.`;
}

interface PrivacyPageProps {
  storefrontSettings: StorefrontSettings;
  onNavigate: (view: AppView) => void;
  onNavigatePath: (path: string) => void;
}

export const PrivacyPage: React.FC<PrivacyPageProps> = ({
  storefrontSettings,
  onNavigate,
  onNavigatePath,
}) => (
  <main className="max-w-[960px] mx-auto px-3.5 sm:px-8 py-8 sm:py-12 space-y-8 sm:space-y-10">
    <div className="border-b border-[#E5E1D8] pb-6 space-y-2">
      <p className="text-xs font-mono text-[#736E65]">h1publishing.com/privacy</p>
      <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#161615] tracking-tight">
        Privacy Policy
      </h1>
      <p className="inline-flex items-center gap-1.5 text-xs font-mono text-[#6B665D] tabular-nums">
        <Calendar className="w-3.5 h-3.5 text-[#B83B28]" />
        <span>Effective {PRIVACY_POLICY_UPDATED}</span>
      </p>
    </div>

    <article className="bg-white border border-[#E5E1D8] rounded-xl p-6 sm:p-10">
      <MarkdownRenderer
        content={buildPrivacyPolicy(storefrontSettings.contactEmail)}
        onNavigatePath={onNavigatePath}
      />
    </article>

    <button
      type="button"
      onClick={() => onNavigate('home')}
      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#161615] hover:text-[#7A3222] transition-colors cursor-pointer"
    >
      <ArrowLeft className="w-3.5 h-3.5" />
      <span>Back to h1 Publishing</span>
    </button>
  </main>
);
