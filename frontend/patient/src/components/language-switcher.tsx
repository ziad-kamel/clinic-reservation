'use client';

import { useLocale, useTranslations } from 'next-intl';
import { routing, type Locale } from '@/i18n/routing';
import { usePathname, useRouter } from '@/i18n/navigation';

// Switches between Arabic and English. The page stays the same, only the locale changes.
export function LanguageSwitcher() {
  const t = useTranslations('nav');
  const tLang = useTranslations('languages');
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();

  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <span className="sr-only">{t('language')}</span>
      <select
        className="rounded-md border border-input bg-background px-2 py-1"
        value={locale}
        onChange={(event) => router.replace(pathname, { locale: event.target.value as Locale })}
      >
        {routing.locales.map((code) => (
          <option key={code} value={code}>
            {tLang(code)}
          </option>
        ))}
      </select>
    </label>
  );
}
