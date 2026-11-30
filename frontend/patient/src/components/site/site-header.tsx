import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { LanguageSwitcher } from '@/components/language-switcher';
import { SiteNav } from './site-nav';

export async function SiteHeader() {
  const meta = await getTranslations('meta');

  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4">
        <Link href="/" className="text-lg font-semibold">
          {meta('title')}
        </Link>
        <div className="flex flex-wrap items-center gap-4">
          <SiteNav />
          <LanguageSwitcher />
        </div>
      </div>
    </header>
  );
}
