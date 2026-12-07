'use client';

import { useTranslations } from 'next-intl';
import { OfferCarousel } from './offer-carousel';
import { DoctorBrowse } from './doctor-browse';
import { LabBookingPanel } from './lab-booking-panel';
import { HeroFigure, HeroHeartPulse } from './hero-figure';
import { HeroCarousel } from './hero-carousel';
import { SectionHeading } from './section-heading';
import { usePatientSession } from './use-patient-session';

// Home page for everyone, signed in or not (D-209): a clinic card, the offers, the lab test booking (card 12.2), then the doctor cards with search (D-229).
export function LandingPage() {
  const t = useTranslations('landing');
  const session = usePatientSession();

  return (
    <section className="flex flex-col gap-10">
      {/* Hero band from the Figma "Patient home" frame: navy to teal. Slide 1 is the clinic welcome (concept D, approved 7 Dec 2026). Health tips follow as slides 2 to 5 (concept 2, arched panel, approved 7 Dec 2026). */}
      <HeroCarousel
        welcome={
          <>
            <div className="relative flex-1">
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
            <HeroFigure className="self-center sm:self-center" />
            <HeroHeartPulse className="mx-auto sm:absolute sm:bottom-6 sm:start-8 sm:mx-0" />
          </>
        }
      />

      <OfferCarousel />

      <section aria-labelledby="home-lab" className="flex flex-col gap-4">
        <SectionHeading id="home-lab" title={t('sectionLab')} />
        <LabBookingPanel />
      </section>

      <section aria-labelledby="home-doctors" className="flex flex-col gap-4">
        <SectionHeading id="home-doctors" title={t('sectionDoctors')} />
        <DoctorBrowse />
      </section>
    </section>
  );
}
