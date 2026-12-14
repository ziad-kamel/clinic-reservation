import { setRequestLocale } from 'next-intl/server';
import { MedicalHistoryForm } from '@/components/site/medical-history-form';
import { notFound } from 'next/navigation';
import { HIDE_1_1_FEATURES } from '@/lib/version';

export default async function MedicalHistoryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  // Hidden in 1.1 (D-277): the page is not found while the switch is on.
  if (HIDE_1_1_FEATURES) notFound();

  return <MedicalHistoryForm />;
}
