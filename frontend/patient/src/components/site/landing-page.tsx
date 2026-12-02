'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiFetch, CLINIC_ID } from '@/lib/api';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { OfferCarousel } from './offer-carousel';
import { usePatientSession } from './use-patient-session';
import type { Doctor, Specialty } from './doctors-list';

// Home page for everyone, signed in or not (D-209): a clinic card, the offers, two search boxes and all doctors.
export function LandingPage() {
  const t = useTranslations('landing');
  const locale = useLocale();
  const session = usePatientSession();
  const [doctors, setDoctors] = useState<Doctor[] | null>(null);
  const [byName, setByName] = useState('');
  const [specialtyId, setSpecialtyId] = useState('');

  useEffect(() => {
    if (!CLINIC_ID) return;
    apiFetch<Doctor[]>(`/doctors?clinicId=${CLINIC_ID}`)
      .then(setDoctors)
      .catch(() => setDoctors([]));
  }, []);

  // Specialties of the listed doctors, for the dropdown (the same source as the doctors page).
  const specialties = useMemo(() => {
    const map = new Map<string, Specialty>();
    for (const d of doctors ?? []) if (d.specialty) map.set(d.specialty.id, d.specialty);
    return [...map.values()];
  }, [doctors]);

  // Partial, case-insensitive match on the doctor's name (D-210); the specialty is picked from the dropdown.
  const shown = useMemo(() => {
    const name = byName.trim().toLowerCase();
    return (doctors ?? []).filter(
      (d) =>
        (!name || d.fullName.toLowerCase().includes(name)) &&
        (!specialtyId || d.specialty?.id === specialtyId),
    );
  }, [doctors, byName, specialtyId]);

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
          <select
            value={specialtyId}
            onChange={(e) => setSpecialtyId(e.target.value)}
            className="rounded-md border border-input bg-background px-3 py-2"
          >
            <option value="">{t('allSpecialties')}</option>
            {specialties.map((s) => (
              <option key={s.id} value={s.id}>
                {locale === 'ar' ? s.nameAr : s.nameEn}
              </option>
            ))}
          </select>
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
                  <div className="mt-auto">
                    {session.status === 'patient' ? (
                      <Button asChild size="sm">
                        <Link href={`/doctors/${d.id}`}>{t('book')}</Link>
                      </Button>
                    ) : (
                      // Not signed in: sign in first, then come back to this doctor's booking.
                      <Button asChild size="sm">
                        <Link href={`/login?next=${encodeURIComponent(`/doctors/${d.id}`)}`}>{t('signInAndBook')}</Link>
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
