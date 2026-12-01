import { setRequestLocale } from 'next-intl/server';
import { ActiveOffers } from '@/components/site/active-offers';

// Public offers page: active offers only, open without login (card 6.2, FR-O3).
export default async function OffersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <ActiveOffers />;
}
