import { setRequestLocale } from 'next-intl/server';
import { MyLabResults } from '@/components/site/my-lab-results';
import { notFound } from 'next/navigation';
import { HIDE_1_1_FEATURES } from '@/lib/version';

// The signed-in patient's published lab results (card 12.6, D-245). Unpublished results never show here.
export default async function LabResultsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  // Hidden in 1.1 (D-277): the page is not found while the switch is on.
  if (HIDE_1_1_FEATURES) notFound();

  return <MyLabResults />;
}
