'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from '@/components/ui/carousel';
import { apiFetch, CLINIC_ID } from '@/lib/api';
import { Link } from '@/i18n/navigation';
import { isBookableOffer, type OfferTargetType } from './offer-type';
import { SectionHeading } from './section-heading';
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
  /** Lab offers only: 'price' is a typed price per test, one bundle (D-347). */
  labPricing?: 'percent' | 'price';
};

// The offers sit in at most two boxes (D-310): 4 offers give 2 per box, 3 give 2 and 1, 2 give 1 per box, 1 fills one box.
export function groupOffersIntoBoxes<T>(items: T[]): T[][] {
  if (items.length === 0) return [];
  const boxCount = Math.min(2, items.length);
  const size = Math.ceil(items.length / boxCount);
  const boxes: T[][] = [];
  for (let i = 0; i < items.length; i += size) boxes.push(items.slice(i, i + size));
  return boxes;
}

// Interval between offers inside a box, in milliseconds. Ziad asked for 5 to 10 seconds (D-209).
const ROTATE_MS = 7000;

type CardProps = {
  offer: ActiveOffer;
  t: ReturnType<typeof useTranslations<'offers'>>;
  locale: string;
  endsFormat: Intl.DateTimeFormat;
};

// One offer card. Lab offers list their main tests with both prices and a Book button (card E, D-309).
function OfferCard({ offer, t, locale, endsFormat }: CardProps) {
  const title = locale === 'ar' ? offer.titleAr : offer.titleEn;
  const session = usePatientSession();
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm">
      {offer.imageUrl && (
        <div className="relative flex aspect-video w-full shrink-0 items-center justify-center bg-muted p-3">
          {/* The image comes from the public bucket, so a plain img tag is enough. */}
          <img src={offer.imageUrl} alt="" className="max-h-full max-w-full object-contain" />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <div className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">
              {offer.labPricing === 'price'
                ? t('priceOnly', {
                    price: Math.round((offer.tests ?? []).reduce((sum, test) => sum + test.finalPrice, 0) * 100) / 100,
                  })
                : offer.discountPercent !== null
                ? t('percentOff', { percent: offer.discountPercent })
                : offer.discountAmount !== null
                  ? t('amountOff', { amount: offer.discountAmount })
                  : t('priceOnly', { price: offer.price ?? '' })}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {t(`types.${offer.targetType}`)}
            </span>
          </div>
          <span className="shrink-0 text-xs text-muted-foreground">
            {t('endsAt', { when: endsFormat.format(new Date(offer.endsAt)) })}
          </span>
        </div>
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">
          {locale === 'ar' ? offer.descriptionAr : offer.descriptionEn}
        </p>
        {offer.targetType === 'lab_test' && offer.tests && offer.tests.length > 0 && (
          <div className="flex flex-col gap-2">
            <LabOfferTestPrices tests={offer.tests} bundle={offer.labPricing === 'price'} />
            <div>
              <LoggedInOnlyGate loggedInOnly={!!offer.loggedInOnly}>
                <LabOfferBook offerId={offer.id} offerTitle={title} tests={offer.tests} />
              </LoggedInOnlyGate>
            </div>
          </div>
        )}
        {/* Only doctor appointment offers can be booked from the card; lab and medicine offers show their details (D-232). */}
        {isBookableOffer(offer.targetType) && offer.bookNow && (
          <div className="mt-auto">
            <LoggedInOnlyGate loggedInOnly={!!offer.loggedInOnly}>
              {offer.targetType === 'general' ? (
                <GeneralOfferBook offerId={offer.id} offerTitle={title} price={offer.price} />
              ) : session.status === 'patient' ? (
                <Button asChild size="sm">
                  <Link href="/doctors">{t('bookNow')}</Link>
                </Button>
              ) : (
                <DoctorOfferBook offerId={offer.id} offerTitle={title} specialtyId={offer.specialtyId ?? null} />
              )}
            </LoggedInOnlyGate>
          </div>
        )}
      </div>
    </div>
  );
}

// One square box with its own carousel of its share of the offers (D-311). It slides with the same embla carousel
// as before: arrows, dots, a smooth slide, and it turns on its own every ROTATE_MS.
function OfferBox({
  offers,
  t,
  locale,
  endsFormat,
}: Omit<CardProps, 'offer'> & { offers: ActiveOffer[] }) {
  const [api, setApi] = useState<CarouselApi>();
  const [index, setIndex] = useState(0);
  const direction = locale === 'ar' ? 'rtl' : 'ltr';

  // Track the visible offer so the dots follow both the timer and the arrows.
  useEffect(() => {
    if (!api) return;
    const onSelect = () => setIndex(api.selectedScrollSnap());
    onSelect();
    api.on('select', onSelect);
    api.on('reInit', onSelect);
    return () => {
      api.off('select', onSelect);
      api.off('reInit', onSelect);
    };
  }, [api]);

  // Timed rotation inside the box: next offer, and back to the first after the last.
  useEffect(() => {
    if (!api || offers.length < 2) return;
    const timer = window.setInterval(() => {
      if (api.canScrollNext()) api.scrollNext();
      else api.scrollTo(0);
    }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [api, offers.length]);

  return (
    <div className="flex h-full flex-col rounded-2xl border bg-card p-3 shadow-sm sm:p-4">
      <Carousel setApi={setApi} opts={{ direction, align: 'start' }} className="w-full">
        <CarouselContent>
          {offers.map((offer) => (
            <CarouselItem key={offer.id}>
              <OfferCard offer={offer} t={t} locale={locale} endsFormat={endsFormat} />
            </CarouselItem>
          ))}
        </CarouselContent>
        {offers.length > 1 && (
          <div
            className="mt-3 flex items-center justify-center gap-3"
            role="group"
            aria-label={t('title')}
          >
            <CarouselPrevious aria-label={t('previous')} className="size-9" />
            <div className="flex gap-2">
              {offers.map((offer, i) => (
                <button
                  key={offer.id}
                  type="button"
                  aria-label={`${i + 1} / ${offers.length}`}
                  aria-current={i === index}
                  onClick={() => api?.scrollTo(i)}
                  className={`h-2 w-2 rounded-full ${i === index ? 'bg-primary' : 'bg-muted-foreground/40'}`}
                />
              ))}
            </div>
            <CarouselNext aria-label={t('next')} className="size-9" />
          </div>
        )}
      </Carousel>
    </div>
  );
}

// Active offers only (the API returns running offers). Two square boxes side by side; each box is its own small carousel
// of its share of the offers (D-310). One offer fills one box.
export function OfferCarousel() {
  const t = useTranslations('offers');
  const tLanding = useTranslations('landing');
  const locale = useLocale();
  const [offers, setOffers] = useState<ActiveOffer[] | null>(null);

  useEffect(() => {
    if (!CLINIC_ID) return;
    apiFetch<ActiveOffer[]>(`/offers/active?clinicId=${CLINIC_ID}`)
      .then(setOffers)
      .catch(() => setOffers([]));
  }, []);

  if (!offers || offers.length === 0) return null;

  const endsFormat = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    hour12: true,
  });
  const boxes = groupOffersIntoBoxes(offers);

  return (
    <section aria-labelledby="home-offers" className="flex flex-col gap-4">
      <SectionHeading id="home-offers" title={tLanding('sectionOffers')} />
      {/* Phones: one carousel with every offer (Ziad, 17 Dec). Wider screens: the split into two boxes (D-311). */}
      <div className="sm:hidden">
        <OfferBox offers={offers} t={t} locale={locale} endsFormat={endsFormat} />
      </div>
      <div className={`hidden gap-4 sm:grid ${boxes.length > 1 ? 'sm:grid-cols-2' : ''}`}>
        {boxes.map((box, boxIndex) => (
          <OfferBox
            key={box.map((offer) => offer.id).join('-') || `box-${boxIndex}`}
            offers={box}
            t={t}
            locale={locale}
            endsFormat={endsFormat}
          />
        ))}
      </div>
    </section>
  );
}
