'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, CLINIC_ID } from '@/lib/api';
import { Link } from '@/i18n/navigation';
import { isBookableOffer, type OfferTargetType } from './offer-type';
import { OfferCardsSkeleton } from './loading-shapes';
import { LabOfferBook, LabOfferTestPrices, type LabOfferTest } from './lab-offer-book';
import { GeneralOfferBook } from './general-offer-book';
import { DoctorOfferBook } from './doctor-offer-book';
import { usePatientSession } from './use-patient-session';
import { LoggedInOnlyGate } from './logged-in-only-gate';

type ActiveOffer = {
  id: string;
  targetType: OfferTargetType;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  imageUrl: string | null;
  /** Doctor visit and lab offers. General offers have a price instead. */
  discountPercent: number | null;
  /** Doctor visit offers of an amount type: the fixed amount off the price. */
  discountAmount: number | null;
  price: number | null;
  /** Doctor visit offers: whether the offer's type shows a Book now button (card 3). */
  bookNow: boolean;
  /** Only signed-in patients can book: a guest sees a Log in to book button instead (26 Dec, ziad). */
  loggedInOnly?: boolean;
  /** Doctor visit offers: the specialization the offer is for, so the popup lists its doctors (D-355). */
  specialtyId?: string | null;
  endsAt: string;
  /** Lab offers only: the main lab tests this offer applies to (card E). */
  tests?: LabOfferTest[];
  /** Lab offers: 'price' is a typed price per test, one bundle (D-347). */
  labPricing?: 'percent' | 'price';
};

// Offers running now, biggest discount first. The list is fetched on each visit, so an offer that has ended
// is gone without any action (FR-O4).
export function ActiveOffers() {
  const t = useTranslations('offers');
  const locale = useLocale();
  const session = usePatientSession();
  const [offers, setOffers] = useState<ActiveOffer[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!CLINIC_ID) {
      setError(t('errors.config'));
      return;
    }
    apiFetch<ActiveOffer[]>(`/offers/active?clinicId=${CLINIC_ID}`)
      .then(setOffers)
      .catch(() => setError(t('errors.load')));
  }, [t]);

  if (error) {
    return <p role="alert" className="text-destructive">{error}</p>;
  }
  if (!offers) {
    return <OfferCardsSkeleton label={t('loading')} />;
  }

  const endsFormat = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', hour12: true });

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      {offers.length === 0 && <p className="text-muted-foreground">{t('empty')}</p>}

      <ul className="grid gap-6 sm:grid-cols-2">
        {offers.map((offer) => (
          <li key={offer.id} className="flex flex-col overflow-hidden rounded-lg border bg-card">
            {offer.imageUrl && (
              // The image comes from the public bucket, so a plain img tag is enough.
              <img src={offer.imageUrl} alt="" className="h-48 w-full object-cover" />
            )}
            <div className="flex flex-1 flex-col gap-3 p-5">
              <p className="text-3xl font-bold text-primary">
                {offer.labPricing === 'price'
                  ? t('priceOnly', {
                      price: Math.round((offer.tests ?? []).reduce((sum, test) => sum + test.finalPrice, 0) * 100) / 100,
                    })
                  : offer.discountPercent !== null
                  ? t('percentOff', { percent: offer.discountPercent })
                  : offer.discountAmount !== null
                    ? t('amountOff', { amount: offer.discountAmount })
                    : t('priceOnly', { price: offer.price ?? '' })}
              </p>
              <p className="text-xs font-medium text-muted-foreground">{t(`types.${offer.targetType}`)}</p>
              <h2 className="text-lg font-medium">
                {locale === 'ar' ? offer.titleAr : offer.titleEn}
              </h2>
              <p className="text-sm text-muted-foreground">{locale === 'ar' ? offer.descriptionAr : offer.descriptionEn}</p>
              <p className="text-xs text-muted-foreground">{t('endsAt', { when: endsFormat.format(new Date(offer.endsAt)) })}</p>
              {/* Lab offers list their main tests with the old and new price, and book from here (card E, D-309). */}
              {offer.targetType === 'lab_test' && offer.tests && offer.tests.length > 0 && (
                <div className="flex flex-col gap-2">
                  <LabOfferTestPrices tests={offer.tests} bundle={offer.labPricing === 'price'} />
                  <div>
                    <LoggedInOnlyGate loggedInOnly={!!offer.loggedInOnly}>
                      <LabOfferBook
                        offerId={offer.id}
                        offerTitle={locale === 'ar' ? offer.titleAr : offer.titleEn}
                        tests={offer.tests}
                      />
                    </LoggedInOnlyGate>
                  </div>
                </div>
              )}
              {/* Only a doctor visit offer whose type has Book now can be booked; other offers show their details only (D-232, card 3). */}
              {isBookableOffer(offer.targetType) && offer.bookNow && (
                <div className="mt-auto">
                  <LoggedInOnlyGate loggedInOnly={!!offer.loggedInOnly}>
                    {offer.targetType === 'general' ? (
                      <GeneralOfferBook
                        offerId={offer.id}
                        offerTitle={locale === 'ar' ? offer.titleAr : offer.titleEn}
                        price={offer.price}
                      />
                    ) : session.status === 'patient' ? (
                      <Button asChild>
                        <Link href="/doctors">{t('bookNow')}</Link>
                      </Button>
                    ) : (
                      <DoctorOfferBook
                        offerId={offer.id}
                        offerTitle={locale === 'ar' ? offer.titleAr : offer.titleEn}
                        specialtyId={offer.specialtyId ?? null}
                      />
                    )}
                  </LoggedInOnlyGate>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
