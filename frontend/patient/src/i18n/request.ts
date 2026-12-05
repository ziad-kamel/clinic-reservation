import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { routing } from './routing';

type Messages = Record<string, Record<string, unknown>>;

// A key a language file does not have yet shows its English text. Arabic contact labels are pending the clinic's approval.
function withEnglishFallback(messages: Messages, english: Messages): Messages {
  const merged: Messages = { ...messages };
  for (const [namespace, values] of Object.entries(english)) {
    merged[namespace] = { ...values, ...messages[namespace] };
  }
  return merged;
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const english: Messages = (await import('../../messages/en.json')).default;

  if (locale === 'en') {
    return { locale, messages: english };
  }
  const localized: Messages = (await import(`../../messages/${locale}.json`)).default;
  return { locale, messages: withEnglishFallback(localized, english) };
});
