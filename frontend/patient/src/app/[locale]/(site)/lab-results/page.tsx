import { setRequestLocale } from 'next-intl/server';
import { MyLabResults } from '@/components/site/my-lab-results';

// The signed-in patient's published lab results (card 12.6, D-245). Unpublished results never show here.
export default async function LabResultsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <MyLabResults />;
}
