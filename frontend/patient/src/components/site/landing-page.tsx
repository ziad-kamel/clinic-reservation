'use client';

import { useTranslations } from 'next-intl';
import { FlaskConical, Stethoscope, Tag, type LucideIcon } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { OfferCarousel } from './offer-carousel';
import { DoctorBrowse } from './doctor-browse';
import { LabBookingPanel } from './lab-booking-panel';
import { HeroFigure, HeroHeartPulse } from './hero-figure';
import { SectionHeading } from './section-heading';
import { usePatientSession } from './use-patient-session';

// Quick links under the hero (V1.1-5b). Labels reuse existing wording, so no new claims are added.
const QUICK_LINKS: { href: '/doctors' | '/offers' | '#home-lab'; label: 'doctors' | 'lab' | 'offers'; icon: LucideIcon }[] = [
  { href: '/doctors', label: 'doctors', icon: Stethoscope },
  { href: '#home-lab', label: 'lab', icon: FlaskConical },
  { href: '/offers', label: 'offers', icon: Tag },
];

// Home page for everyone, signed in or not (D-209): a clinic card, the offers, the lab test booking (card 12.2), then the doctor cards with search (D-229).
export function LandingPage() {
  const t = useTranslations('landing');
  const tNav = useTranslations('nav');
  const session = usePatientSession();

  return (
    <section className="flex flex-col gap-10">
      {/* Hero band from the Figma "Patient home" frame: navy to teal. Concept D (arched panel, own art) approved by ziad 7 Dec 2026. Phrase option 2, key phrase in turquoise (#40e0d0, replaced amber per ziad 7 Dec 2026). */}
      <div className="relative flex flex-col gap-6 overflow-hidden rounded-3xl bg-gradient-to-r from-navy to-primary p-6 text-white shadow-lg shadow-navy/10 sm:min-h-[380px] sm:flex-row sm:items-center sm:justify-between sm:gap-10 sm:p-10">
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
        <HeroFigure className="self-end sm:self-center" />
        <HeroHeartPulse className="mx-auto sm:absolute sm:bottom-6 sm:start-8 sm:mx-0" />
      </div>

      <nav aria-label={tNav('menu')} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {QUICK_LINKS.map(({ href, label, icon: Icon }) => {
          const text = label === 'lab' ? t('sectionLab') : tNav(label);
          return (
            <Link
              key={label}
              href={href}
              className="group flex items-center gap-4 rounded-2xl border border-border bg-white p-5 shadow-sm transition-all duration-200 motion-safe:hover:-translate-y-0.5 hover:shadow-md hover:border-primary/40"
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-bright-teal/20 text-primary transition-transform duration-200 motion-safe:group-hover:scale-105">
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <span className="text-lg font-semibold text-navy">{text}</span>
            </Link>
          );
        })}
      </nav>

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
