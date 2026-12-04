'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, CLINIC_ID } from '@/lib/api';
import { Link } from '@/i18n/navigation';
import { isBookableOffer, type OfferTargetType } from './offer-type';

type ActiveOffer = {
  id: string;
  targetType: OfferTargetType;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  imageUrl: string | null;
  discountPercent: number;
  endsAt: string;
};

// Interval between offers, in milliseconds. Ziad asked for 5 to 10 seconds (D-209).
const ROTATE_MS = 7000;

// Active offers only (the API returns running offers), one at a time, repeating.
export function OfferCarousel() {
  const t = useTranslations('offers');
  const locale = useLocale();
  const [offers, setOffers] = useState<ActiveOffer[] | null>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!CLINIC_ID) return;
    apiFetch<ActiveOffer[]>(`/offers/active?clinicId=${CLINIC_ID}`)
      .then(setOffers)
      .catch(() => setOffers([]));
  }, []);

  useEffect(() => {
    if (!offers || offers.length < 2) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % offers.length), ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [offers]);

  if (!offers || offers.length === 0) return null;

  const offer = offers[index % offers.length];
  const endsFormat = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', hour12: true });

  return (
    <section aria-label={t('title')} className="flex flex-col gap-3">
      {/* Fixed-size card: the image is scaled to fit its frame, so a large photo never changes the card's size. */}
      <div className="flex h-44 flex-col overflow-hidden rounded-xl border bg-card shadow-sm sm:h-40 sm:flex-row">
        {offer.imageUrl && (
          <div className="relative flex h-24 w-full shrink-0 items-center justify-center bg-muted p-3 sm:h-full sm:w-44">
            {/* The image comes from the public bucket, so a plain img tag is enough. */}
            <img src={offer.imageUrl} alt="" className="max-h-full max-w-full object-contain" />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">
                {t('percentOff', { percent: offer.discountPercent })}
              </span>
              <span className="truncate text-xs text-muted-foreground">{t(`types.${offer.targetType}`)}</span>
            </div>
            <span className="shrink-0 truncate text-xs text-muted-foreground">{t('endsAt', { when: endsFormat.format(new Date(offer.endsAt)) })}</span>
          </div>
          <h2 className="truncate text-base font-semibold">{locale === 'ar' ? offer.titleAr : offer.titleEn}</h2>
          <p className="line-clamp-2 text-sm text-muted-foreground">{locale === 'ar' ? offer.descriptionAr : offer.descriptionEn}</p>
          {/* Only doctor appointment offers can be booked; lab and medicine offers show their details only (D-232). */}
          {isBookableOffer(offer.targetType) && (
            <div className="mt-auto">
              <Button asChild size="sm">
                <Link href="/doctors">{t('bookNow')}</Link>
              </Button>
            </div>
          )}
        </div>
      </div>
      {offers.length > 1 && (
        <div className="flex justify-center gap-2" role="group" aria-label={t('title')}>
          {offers.map((o, i) => (
            <button
              key={o.id}
              type="button"
              aria-label={`${i + 1} / ${offers.length}`}
              aria-current={i === index % offers.length}
              onClick={() => setIndex(i)}
              className={`h-2 w-2 rounded-full ${i === index % offers.length ? 'bg-primary' : 'bg-muted-foreground/40'}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
