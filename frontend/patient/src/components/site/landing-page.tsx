'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiFetch, CLINIC_ID } from '@/lib/api';
import { Link } from '@/i18n/navigation';
import { OfferCarousel } from './offer-carousel';
import { usePatientSession } from './use-patient-session';
import type { Doctor } from './doctors-list';

// Home page for everyone, signed in or not (D-209): a clinic card, the offers, two search boxes and all doctors.
export function LandingPage() {
  const t = useTranslations('landing');
  const locale = useLocale();
  const session = usePatientSession();
  const [doctors, setDoctors] = useState<Doctor[] | null>(null);
  const [byName, setByName] = useState('');
  const [bySpecialty, setBySpecialty] = useState('');

  useEffect(() => {
    if (!CLINIC_ID) return;
    apiFetch<Doctor[]>(`/doctors?clinicId=${CLINIC_ID}`)
      .then(setDoctors)
      .catch(() => setDoctors([]));
  }, []);

  // Partial, case-insensitive match on the doctor's name and on the specialty name in either language (D-210).
  const shown = useMemo(() => {
    const name = byName.trim().toLowerCase();
    const spec = bySpecialty.trim().toLowerCase();
    return (doctors ?? []).filter((d) => {
      const specNames = d.specialty ? [d.specialty.nameAr, d.specialty.nameEn].map((n) => n.toLowerCase()) : [];
      return (
        (!name || d.fullName.toLowerCase().includes(name)) &&
        (!spec || specNames.some((n) => n.includes(spec)))
      );
    });
  }, [doctors, byName, bySpecialty]);

  const specialtyName = (d: Doctor) => (d.specialty ? (locale === 'ar' ? d.specialty.nameAr : d.specialty.nameEn) : '');

  return (
    <section className="flex flex-col gap-8">
      <div className="rounded-lg border bg-card p-6">
        <p className="text-xl font-semibold">{t('phrase')}</p>
        {session.status === 'patient' && <p className="mt-1 text-sm text-muted-foreground">{t('welcomeBack', { name: session.name })}</p>}
      </div>

      <OfferCarousel />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          {t('searchName')}
          <input
            type="search"
            value={byName}
            onChange={(e) => setByName(e.target.value)}
            className="rounded-md border border-input bg-background px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('searchSpecialty')}
          <input
            type="search"
            value={bySpecialty}
            onChange={(e) => setBySpecialty(e.target.value)}
            className="rounded-md border border-input bg-background px-3 py-2"
          />
        </label>
      </div>

      {!doctors ? (
        <p className="text-muted-foreground">{t('loading')}</p>
      ) : shown.length === 0 ? (
        <p className="text-muted-foreground">{t('noMatch')}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {shown.map((d) => (
            <li key={d.id} className="flex gap-4 rounded-lg border bg-card p-4">
              {d.photoUrl ? (
                // Doctor photos come from the public bucket (D-211).
                <img src={d.photoUrl} alt="" className="h-20 w-20 flex-none rounded-md object-cover" />
              ) : (
                <div aria-hidden className="flex h-20 w-20 flex-none items-center justify-center rounded-md bg-muted text-2xl text-muted-foreground">
                  {d.fullName.charAt(0)}
                </div>
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="truncate font-medium">{d.fullName}</p>
                {specialtyName(d) && <p className="text-sm text-muted-foreground">{specialtyName(d)}</p>}
                {d.bookable ? (
                  <p className="text-sm">
                    {t('appointmentPrice')}: {d.price}
                    {d.consultationPrice !== null && (
                      <>
                        {' · '}
                        {t('consultationPrice')}: {d.consultationPrice}
                      </>
                    )}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">{t('notBookable')}</p>
                )}
                {d.bookable && (
                  <Link href={`/doctors/${d.id}`} className="mt-auto w-fit text-sm text-primary underline-offset-4 hover:underline">
                    {t('book')}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
