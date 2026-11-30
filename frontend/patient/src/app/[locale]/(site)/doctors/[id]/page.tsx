import { setRequestLocale } from 'next-intl/server';
import { DoctorPage } from '@/components/site/doctor-page';

export default async function DoctorDetailPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  return <DoctorPage id={id} />;
}
