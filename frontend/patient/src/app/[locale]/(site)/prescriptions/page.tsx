import { setRequestLocale } from 'next-intl/server';
import { MyPrescriptions } from '@/components/site/my-prescriptions';

// The signed-in patient's own prescriptions, with a download for each (card 4.3, FR-P9).
export default async function PrescriptionsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <MyPrescriptions />;
}
