'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiFetch, CLINIC_ID } from '@/lib/api';
import { Link, usePathname } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { DoctorRateDialog } from './doctor-rate-dialog';
import { PriceTicket, WorkingDays, type ScheduleWindow } from './doctor-card-parts';
import { usePatientSession } from './use-patient-session';
import { DoctorCardsSkeleton } from './loading-shapes';

export type Specialty = { id: string; nameAr: string; nameEn: string };
export type Doctor = {
  id: string;
  fullName: string;
  specialty: Specialty | null;
  price: number | null;
  consultationPrice: number | null;
  photoUrl: string | null;
  slotMinutes: number | null;
  bookable: boolean;
  averageStars: number | null;
  ratingCount: number;
  schedule: ScheduleWindow[];
};

/**
 * The doctor cards with a photo, search by name and by specialty, and rating (D-209, D-210, D-229).
 * The home page and the doctors page both show this, so the cards are the same on both.
 * A signed-in patient can rate any doctor here, with no visit needed (D-228).
 */
export function DoctorBrowse() {
  const t = useTranslations('doctorCards');
  const locale = useLocale();
  const pathname = usePathname();
  const session = usePatientSession();
  const [doctors, setDoctors] = useState<Doctor[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [byName, setByName] = useState('');
  const [specialtyId, setSpecialtyId] = useState('');
  const [rating, setRating] = useState<Doctor | null>(null);
  const [savedFor, setSavedFor] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!CLINIC_ID) {
      setLoadError(true);
      return;
    }
    apiFetch<Doctor[]>(`/doctors?clinicId=${CLINIC_ID}`)
      .then((list) => {
        setLoadError(false);
        setDoctors(list);
      })
      .catch(() => setLoadError(true));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Specialty choices come from the doctors who are listed, so there is no separate endpoint.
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

  const specialtyName = (d: Doctor) =>
    d.specialty ? (locale === 'ar' ? d.specialty.nameAr : d.specialty.nameEn) : '';

  function saved(doctor: Doctor) {
    setRating(null);
    setSavedFor(doctor.fullName);
    load();
  }

  return (
    <div className="flex flex-col gap-6">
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

      {savedFor && (
        <p role="status" className="rounded-md border bg-card p-3 text-sm">
          {t('thanks', { doctor: savedFor })}
        </p>
      )}

      {loadError ? (
        <p role="alert" className="text-destructive">
          {CLINIC_ID ? t('loadError') : t('configError')}
        </p>
      ) : !doctors ? (
        <DoctorCardsSkeleton label={t('loading')} />
      ) : shown.length === 0 ? (
        <p className="text-muted-foreground">{t('noMatch')}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {shown.map((d) => (
            <li key={d.id} className="flex flex-col gap-4 rounded-lg border bg-card p-4 transition duration-200 hover:shadow-md motion-safe:hover:-translate-y-0.5">
              <div className="flex gap-4">
                {d.photoUrl ? (
                  // Doctor photos come from the public bucket (D-211).
                  <img
                    src={d.photoUrl}
                    alt=""
                    className="h-20 w-20 flex-none rounded-md object-cover"
                  />
                ) : (
                  <div
                    aria-hidden
                    className="flex h-20 w-20 flex-none items-center justify-center rounded-md bg-muted text-2xl text-muted-foreground"
                  >
                    {d.fullName.charAt(0)}
                  </div>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="truncate font-medium">{d.fullName}</p>
                  {specialtyName(d) && (
                    <p className="text-sm text-muted-foreground">{specialtyName(d)}</p>
                  )}
                </div>
              </div>

              {d.bookable && d.price !== null ? (
                <PriceTicket
                  visitLabel={t('appointmentPrice')}
                  visit={d.price}
                  consultationLabel={t('consultationPrice')}
                  consultation={d.consultationPrice}
                />
              ) : (
                <p className="text-sm text-muted-foreground">{t('notBookable')}</p>
              )}

              <WorkingDays
                schedule={d.schedule}
                locale={locale}
                label={t('workingDays')}
                emptyLabel={t('noSchedule')}
              />

              {d.bookable && (
                <div>
                  {session.status === 'patient' ? (
                    <Button asChild size="sm">
                      <Link href={`/doctors/${d.id}`}>{t('book')}</Link>
                    </Button>
                  ) : (
                    // Not signed in: sign in first, then come back to this doctor's booking.
                    <Button asChild size="sm">
                      <Link href={`/login?next=${encodeURIComponent(`/doctors/${d.id}`)}`}>
                        {t('signInAndBook')}
                      </Link>
                    </Button>
                  )}
                </div>
              )}

              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
                <span>
                  {d.ratingCount > 0 && d.averageStars !== null
                    ? t('ratingLabel', { average: d.averageStars.toFixed(1), count: d.ratingCount })
                    : t('noRatings')}
                </span>
                {session.status === 'patient' ? (
                  <Button variant="outline" size="sm" onClick={() => setRating(d)}>
                    {t('rateDoctor')}
                  </Button>
                ) : session.status === 'guest' ? (
                  <Link
                    href={`/login?next=${encodeURIComponent(pathname)}`}
                    className="underline underline-offset-4"
                  >
                    {t('signInToRate')}
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {rating && (
        <DoctorRateDialog
          doctorId={rating.id}
          doctorName={rating.fullName}
          onClose={() => setRating(null)}
          onSaved={() => saved(rating)}
        />
      )}
    </div>
  );
}
