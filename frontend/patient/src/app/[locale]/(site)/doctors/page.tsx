import { getTranslations, setRequestLocale } from 'next-intl/server';
import { DoctorBrowse } from '@/components/site/doctor-browse';

export default async function DoctorsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('doctors');

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>
      <DoctorBrowse />
    </section>
  );
}
