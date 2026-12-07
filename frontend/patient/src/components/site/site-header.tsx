import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { LanguageSwitcher } from '@/components/language-switcher';
import { SiteNav } from './site-nav';

export async function SiteHeader() {
  const t = await getTranslations('header');

  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4">
        <Link href="/" className="flex items-center gap-3">
          {/* Clinic mark (209x240). Decorative, the name is written next to it. */}
          <Image
            src="/brand/clinic-mark.png"
            alt=""
            width={209}
            height={240}
            priority
            className="h-10 w-auto"
          />
          <span className="text-lg font-bold text-navy">{t('clinicName')}</span>
        </Link>
        <div className="flex flex-wrap items-center gap-4">
          <SiteNav />
          <LanguageSwitcher />
        </div>
      </div>
    </header>
  );
}
