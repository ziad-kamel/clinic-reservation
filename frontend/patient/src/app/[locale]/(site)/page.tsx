import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-semibold">{t('title')}</h1>
      <p className="text-lg text-muted-foreground">{t('subtitle')}</p>
      <div>
        <Link href="/login" className="inline-block rounded-md bg-primary px-4 py-2 text-primary-foreground hover:opacity-90">
          {t('signIn')}
        </Link>
      </div>
    </section>
  );
}
