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
        <Link href="/" aria-label={t('clinicName')} className="flex items-center">
          {/* Clinic logo (the name and tagline are part of the image). Height 48px, width follows the 250x87 ratio. */}
          <Image
            src="/brand/clinic-logo.png"
            alt={t('clinicName')}
            width={250}
            height={87}
            priority
            className="h-12 w-auto"
          />
        </Link>
        <div className="flex flex-wrap items-center gap-4">
          <SiteNav />
          <LanguageSwitcher />
        </div>
      </div>
    </header>
  );
}
