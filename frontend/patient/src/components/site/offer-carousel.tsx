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
  /** Lab offers only: the main lab tests this offer applies to (card E). */
  tests?: LabOfferTest[];
};

// The offers sit in at most two boxes (D-310): 4 offers give 2 per box, 2 give 1 per box, 1 fills one box.
export function groupOffersIntoBoxes<T>(items: T[]): T[][] {
  if (items.length === 0) return [];
  const boxCount = Math.min(2, items.length);
  const size = Math.ceil(items.length / boxCount);
  const boxes: T[][] = [];
  for (let i = 0; i < items.length; i += size) boxes.push(items.slice(i, i + size));
  return boxes;
}

// Interval between offers, in milliseconds. Ziad asked for 5 to 10 seconds (D-209).
const ROTATE_MS = 7000;

// Active offers only (the API returns running offers), one at a time, repeating.
// Built on the shadcn carousel (embla): arrows, dots and the timed rotation all drive the same embla instance.
export function OfferCarousel() {
  const t = useTranslations('offers');
  const tLanding = useTranslations('landing');
  const locale = useLocale();
  const [offers, setOffers] = useState<ActiveOffer[] | null>(null);
  const [api, setApi] = useState<CarouselApi>();
  const [index, setIndex] = useState(0);
  const boxes = offers ? groupOffersIntoBoxes(offers) : [];

  useEffect(() => {
    if (!CLINIC_ID) return;
    apiFetch<ActiveOffer[]>(`/offers/active?clinicId=${CLINIC_ID}`)
      .then(setOffers)
      .catch(() => setOffers([]));
  }, []);

  // Track the visible slide so the dots follow both the timer and the arrows.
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

  // Timed rotation: move to the next offer, and go back to the first one after the last.
  useEffect(() => {
    if (!api || boxes.length < 2) return;
    const timer = window.setInterval(() => {
      if (api.canScrollNext()) api.scrollNext();
      else api.scrollTo(0);
    }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [api, boxes.length]);

  if (!offers || offers.length === 0) return null;

  const endsFormat = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    hour12: true,
  });
  const direction = locale === 'ar' ? 'rtl' : 'ltr';

  return (
    <section aria-labelledby="home-offers" className="flex flex-col gap-4">
      <SectionHeading id="home-offers" title={tLanding('sectionOffers')} />
      <Carousel setApi={setApi} opts={{ direction, align: 'start' }} className="w-full">
        <CarouselContent>
          {boxes.map((box, boxIndex) => (
            <CarouselItem key={`box-${boxIndex}`}>
              <div className="flex h-full flex-col gap-3 rounded-2xl border bg-card p-3 sm:p-4">
                {box.map((offer) => (
                  <div key={offer.id}>
                  {/* Desktop: a fixed-height row with the image scaled to its frame. Mobile: the card grows with its text,
                      so nothing is cut off. */}
                  <div className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition duration-200 hover:shadow-md motion-safe:hover:-translate-y-0.5 sm:min-h-[10rem] sm:flex-row">
                    {offer.imageUrl && (
                      <div className="relative flex h-24 w-full shrink-0 items-center justify-center bg-muted p-3 sm:h-full sm:w-44">
                        {/* The image comes from the public bucket, so a plain img tag is enough. */}
                        <img
                          src={offer.imageUrl}
                          alt=""
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                    )}
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">
                            {t('percentOff', { percent: offer.discountPercent })}
                          </span>
                          <span className="truncate text-xs text-muted-foreground">
                            {t(`types.${offer.targetType}`)}
                          </span>
                        </div>
                        <span className="shrink-0 truncate text-xs text-muted-foreground">
                          {t('endsAt', { when: endsFormat.format(new Date(offer.endsAt)) })}
                        </span>
                      </div>
                      <h2 className="truncate text-base font-semibold">
                        {locale === 'ar' ? offer.titleAr : offer.titleEn}
                      </h2>
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {locale === 'ar' ? offer.descriptionAr : offer.descriptionEn}
                      </p>
                      {/* Lab offers list their main tests with the old and new price, and book from here (card E, D-309). */}
                      {offer.targetType === 'lab_test' && offer.tests && offer.tests.length > 0 && (
                        <div className="flex flex-col gap-2">
                          <LabOfferTestPrices tests={offer.tests} />
                          <div>
                            <LabOfferBook
                              offerTitle={locale === 'ar' ? offer.titleAr : offer.titleEn}
                              tests={offer.tests}
                            />
                          </div>
                        </div>
                      )}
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
                  </div>
                ))}
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        {boxes.length > 1 && (
          <div
            className="mt-3 flex items-center justify-center gap-3"
            role="group"
            aria-label={t('title')}
          >
            <CarouselPrevious aria-label={t('previous')} className="size-9" />
            <div className="flex gap-2">
              {boxes.map((_, i) => (
                <button
                  key={`box-${i}`}
                  type="button"
                  aria-label={`${i + 1} / ${boxes.length}`}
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
    </section>
  );
}
