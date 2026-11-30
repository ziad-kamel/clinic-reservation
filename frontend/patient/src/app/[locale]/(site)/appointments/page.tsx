import { setRequestLocale } from 'next-intl/server';
import { MyAppointments } from '@/components/site/my-appointments';

export default async function AppointmentsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <MyAppointments />;
}
