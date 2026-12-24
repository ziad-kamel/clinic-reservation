'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { apiFetch, CLINIC_ID } from '@/lib/api';
import { OfferCarousel } from './offer-carousel';
import { DoctorBrowse } from './doctor-browse';
import { SectionHeading } from './section-heading';
import { usePatientSession } from './use-patient-session';

type HeroPicture = { url: string | null };

// Home page for everyone, signed in or not (D-209): a clinic card, the offers, the lab test booking (card 12.2), then the doctor cards with search (D-229).
export function LandingPage() {
  const t = useTranslations('landing');
  const session = usePatientSession();
  // The clinic's picture (card 1). Null when none is uploaded: the hero keeps its gradient.
  const [picture, setPicture] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<HeroPicture>(`/clinic/hero?clinicId=${CLINIC_ID}`)
      .then((result) => setPicture(result.url))
      .catch(() => setPicture(null));
  }, []);

  const text = (
    <div className="relative max-w-2xl">
      <p className="text-2xl font-semibold leading-snug sm:text-4xl">
        {t('phraseLead')}{' '}
        <span className="text-[#40e0d0]">{t('phraseHighlight')}</span>
      </p>
      {session.status === 'patient' && (
        <p className="mt-3 text-base text-bright-teal sm:text-lg">
          {t('welcomeBack', { name: session.name })}
        </p>
      )}
    </div>
  );

  return (
    <section className="flex flex-col gap-10">
      {/* Hero band (card 1). With the clinic's picture, the whole picture fits inside the band (option a), with navy where it does not fill. Without one, the navy-to-teal gradient keeps the text in the lower part of the band. */}
      {picture ? (
        <div className="group relative flex min-h-[260px] flex-col items-center justify-end overflow-hidden rounded-3xl bg-navy p-6 pb-5 text-center text-white shadow-lg shadow-navy/10 sm:min-h-[380px] sm:p-10 sm:pb-6">
          {/* The whole picture fits inside the band. Where its shape differs, a blurred copy of the picture fills the sides or top. The picture is decorative: the text says what the page is for. */}
          {/* Blurred copy of the picture fills the band behind it, so the sides or top are not plain navy. */}
          <img src={picture} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl" />
          <img src={picture} alt="" className="absolute inset-0 h-full w-full object-contain" />
          <div className="relative flex flex-col items-center">{text}</div>
        </div>
      ) : (
        <div className="group relative flex min-h-[260px] flex-col items-center justify-end overflow-hidden rounded-3xl bg-gradient-to-r from-navy to-primary p-6 pb-5 text-center text-white shadow-lg shadow-navy/10 sm:min-h-[380px] sm:p-10 sm:pb-6">
          {text}
        </div>
      )}

      <OfferCarousel />

      <section aria-labelledby="home-doctors" className="flex flex-col gap-4">
        <SectionHeading id="home-doctors" title={t('sectionDoctors')} />
        <DoctorBrowse />
      </section>
    </section>
  );
}
