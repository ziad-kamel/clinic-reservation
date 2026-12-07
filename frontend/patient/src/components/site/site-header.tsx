import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { LanguageSwitcher } from '@/components/language-switcher';
import { SiteNav } from './site-nav';

export async function SiteHeader() {
  const t = await getTranslations('header');

  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:py-4">
        <Link href="/" className="order-1 flex items-center gap-2 sm:gap-3">
          {/* Clinic mark (209x240). Decorative, the name is written next to it. */}
          <Image
            src="/brand/clinic-mark.png"
            alt=""
            width={209}
            height={240}
            priority
            className="h-8 w-auto sm:h-10"
          />
          <span className="text-base font-bold text-navy sm:text-lg">{t('clinicName')}</span>
        </Link>
        <div className="order-2 ms-auto sm:order-3 sm:ms-0">
          <LanguageSwitcher />
        </div>
        <div className="order-3 w-full sm:order-2 sm:ms-auto sm:w-auto">
          <SiteNav />
        </div>
      </div>
    </header>
  );
}
