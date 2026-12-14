import { setRequestLocale } from 'next-intl/server';
import { MyPrescriptions } from '@/components/site/my-prescriptions';
import { notFound } from 'next/navigation';
import { HIDE_1_1_FEATURES } from '@/lib/version';

// The signed-in patient's own prescriptions, with a download for each (card 4.3, FR-P9).
export default async function PrescriptionsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  // Hidden in 1.1 (D-277): the page is not found while the switch is on.
  if (HIDE_1_1_FEATURES) notFound();

  return <MyPrescriptions />;
}
