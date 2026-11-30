import { setRequestLocale } from 'next-intl/server';
import { DoctorsList } from '@/components/site/doctors-list';

export default async function DoctorsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <DoctorsList />;
}
