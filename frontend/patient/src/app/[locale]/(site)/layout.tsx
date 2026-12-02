import { PasswordGate } from '@/components/site/password-gate';
import { SiteFooter } from '@/components/site/site-footer';
import { RatingPrompt } from '@/components/site/rating-prompt';
import { SiteHeader } from '@/components/site/site-header';

// Header and footer shared by every public page of the patient site.
export default function SiteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">{children}</main>
      <SiteFooter />
      <PasswordGate />
      <RatingPrompt />
    </div>
  );
}
