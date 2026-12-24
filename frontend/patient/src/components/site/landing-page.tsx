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

  return (
    <section className="flex flex-col gap-10">
      {/* Hero band (card 1): the clinic's uploaded picture, or the navy-to-teal gradient when none is uploaded. The text is centred, with a dark layer over a picture so it stays readable. */}
      <div
        className={
          picture
            ? 'group relative flex flex-col items-center justify-center overflow-hidden rounded-3xl bg-navy bg-cover bg-center p-6 text-center text-white shadow-lg shadow-navy/10 sm:min-h-[380px] sm:p-10'
            : 'group relative flex flex-col items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-r from-navy to-primary p-6 text-center text-white shadow-lg shadow-navy/10 sm:min-h-[380px] sm:p-10'
        }
        style={picture ? { backgroundImage: `url("${picture}")` } : undefined}
      >
        {picture && <div aria-hidden="true" className="absolute inset-0 bg-navy/60" />}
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
      </div>

      <OfferCarousel />

      <section aria-labelledby="home-doctors" className="flex flex-col gap-4">
        <SectionHeading id="home-doctors" title={t('sectionDoctors')} />
        <DoctorBrowse />
      </section>
    </section>
  );
}
