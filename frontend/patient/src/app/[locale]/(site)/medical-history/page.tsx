import { setRequestLocale } from 'next-intl/server';
import { MedicalHistoryForm } from '@/components/site/medical-history-form';

export default async function MedicalHistoryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <MedicalHistoryForm />;
}
