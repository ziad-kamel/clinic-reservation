import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { LanguageSwitcher } from '@/components/language-switcher';

export async function SiteHeader() {
  const t = await getTranslations('nav');
  const meta = await getTranslations('meta');

  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4">
        <Link href="/" className="text-lg font-semibold">
          {meta('title')}
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/" className="hover:underline">
            {t('home')}
          </Link>
          <Link href="/login" className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground hover:opacity-90">
            {t('signIn')}
          </Link>
          <LanguageSwitcher />
        </nav>
      </div>
    </header>
  );
}
