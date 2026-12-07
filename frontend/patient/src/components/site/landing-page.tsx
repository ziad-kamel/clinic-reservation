'use client';

import { useTranslations } from 'next-intl';
import { OfferCarousel } from './offer-carousel';
import { DoctorBrowse } from './doctor-browse';
import { LabBookingPanel } from './lab-booking-panel';
import { HeroFigure } from './hero-figure';
import { usePatientSession } from './use-patient-session';

// Home page for everyone, signed in or not (D-209): a clinic card, the offers, the lab test booking (card 12.2), then the doctor cards with search (D-229).
export function LandingPage() {
  const t = useTranslations('landing');
  const session = usePatientSession();

  return (
    <section className="flex flex-col gap-10">
      {/* Hero band from the Figma "Patient home" frame: navy to teal. Phrase option 2 (warm, amber key phrase) picked by ziad 7 Dec 2026. Figure approved 7 Dec 2026. */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-navy to-primary p-6 text-white shadow-lg shadow-navy/10 sm:p-10">
        <HeroFigure />
        <div className="relative">
          <p className="text-2xl font-semibold leading-snug sm:text-4xl">
            {t('phraseLead')}{' '}
            <span className="text-amber-300">{t('phraseHighlight')}</span>
          </p>
          {session.status === 'patient' && (
            <p className="mt-3 text-base text-bright-teal sm:text-lg">
              {t('welcomeBack', { name: session.name })}
            </p>
          )}
        </div>
      </div>

      <OfferCarousel />

      <LabBookingPanel />

      <DoctorBrowse />
    </section>
  );
}
