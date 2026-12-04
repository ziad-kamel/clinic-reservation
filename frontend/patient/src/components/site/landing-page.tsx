'use client';

import { useTranslations } from 'next-intl';
import { OfferCarousel } from './offer-carousel';
import { DoctorBrowse } from './doctor-browse';
import { LabBookingPanel } from './lab-booking-panel';
import { usePatientSession } from './use-patient-session';

// Home page for everyone, signed in or not (D-209): a clinic card, the offers, the lab test booking (card 12.2), then the doctor cards with search (D-229).
export function LandingPage() {
  const t = useTranslations('landing');
  const session = usePatientSession();

  return (
    <section className="flex flex-col gap-8">
      <div className="rounded-lg border bg-card p-6">
        <p className="text-xl font-semibold">{t('phrase')}</p>
        {session.status === 'patient' && (
          <p className="mt-1 text-sm text-muted-foreground">
            {t('welcomeBack', { name: session.name })}
          </p>
        )}
      </div>

      <OfferCarousel />

      <LabBookingPanel />

      <DoctorBrowse />
    </section>
  );
}
