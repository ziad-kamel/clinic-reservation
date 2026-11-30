import { defineRouting } from 'next-intl/routing';

// Arabic is the default for clinic staff and patients. English is the second language (D-135).
export const routing = defineRouting({
  locales: ['ar', 'en'],
  defaultLocale: 'ar',
});

export type Locale = (typeof routing.locales)[number];
