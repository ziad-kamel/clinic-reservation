'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiFetch, CLINIC_ID } from '@/lib/api';
import { Link } from '@/i18n/navigation';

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
};

// Doctors of the clinic, with a specialty filter (card 2.3, D-155).
export function DoctorsList() {
  const t = useTranslations('doctors');
  const locale = useLocale();
  const [doctors, setDoctors] = useState<Doctor[] | null>(null);
  const [specialtyId, setSpecialtyId] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!CLINIC_ID) {
      setError(t('errors.config'));
      return;
    }
    apiFetch<Doctor[]>(`/doctors?clinicId=${CLINIC_ID}`)
      .then(setDoctors)
      .catch(() => setError(t('errors.load')));
  }, [t]);

  // Specialty choices come from the doctors who are listed, so there is no separate endpoint.
  const specialties = useMemo(() => {
    const map = new Map<string, Specialty>();
    for (const d of doctors ?? []) if (d.specialty) map.set(d.specialty.id, d.specialty);
    return [...map.values()];
  }, [doctors]);

  if (error) {
    return <p role="alert" className="text-destructive">{error}</p>;
  }
  if (!doctors) {
    return <p className="text-muted-foreground">{t('loading')}</p>;
  }

  const shown = specialtyId ? doctors.filter((d) => d.specialty?.id === specialtyId) : doctors;
  const name = (s: Specialty) => (locale === 'ar' ? s.nameAr : s.nameEn);

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      <label className="flex max-w-xs flex-col gap-1 text-sm">
        {t('filter')}
        <select value={specialtyId} onChange={(e) => setSpecialtyId(e.target.value)} className="rounded-md border border-input bg-background px-3 py-2">
          <option value="">{t('all')}</option>
          {specialties.map((s) => (
            <option key={s.id} value={s.id}>
              {name(s)}
            </option>
          ))}
        </select>
      </label>

      {shown.length === 0 ? (
        <p className="text-muted-foreground">{t('empty')}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {shown.map((d) => (
            <li key={d.id} className="flex flex-col gap-2 rounded-lg border bg-card p-5">
              <Link href={`/doctors/${d.id}`} className="text-lg font-medium underline-offset-4 hover:underline">
                {d.fullName}
              </Link>
              {d.specialty && <span className="text-sm text-muted-foreground">{name(d.specialty)}</span>}
              <span className="text-sm">
                {d.ratingCount > 0 && d.averageStars !== null
                  ? t('ratingLabel', { average: d.averageStars.toFixed(1), count: d.ratingCount })
                  : t('noRatings')}
              </span>
              {d.bookable ? (
                <span className="text-sm">
                  {t('price')}: {d.price} · {t('slot', { minutes: d.slotMinutes ?? 0 })}
                </span>
              ) : (
                <span className="text-sm text-muted-foreground">{t('notBookable')}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
