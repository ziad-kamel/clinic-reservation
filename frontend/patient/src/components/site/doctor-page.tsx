'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiFetch, CLINIC_ID } from '@/lib/api';
import { Link } from '@/i18n/navigation';
import { DoctorCalendar } from './doctor-calendar';
import type { Doctor } from './doctor-browse';
import { DoctorPageSkeleton } from './loading-shapes';

// One doctor: name, specialty and the calendar of free days and times.
export function DoctorPage({ id }: { id: string }) {
  const t = useTranslations('doctors');
  const locale = useLocale();
  const [doctor, setDoctor] = useState<Doctor | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!CLINIC_ID) {
      setError(t('errors.config'));
      return;
    }
    apiFetch<Doctor[]>(`/doctors?clinicId=${CLINIC_ID}`)
      .then((list) => setDoctor(list.find((d) => d.id === id) ?? null))
      .catch(() => setError(t('errors.load')));
  }, [id, t]);

  if (error) {
    return <p role="alert" className="text-destructive">{error}</p>;
  }
  if (doctor === undefined) {
    return <DoctorPageSkeleton label={t('loading')} />;
  }
  if (doctor === null) {
    return <p role="alert" className="text-destructive">{t('errors.notFound')}</p>;
  }

  const specialty = doctor.specialty ? (locale === 'ar' ? doctor.specialty.nameAr : doctor.specialty.nameEn) : null;

  return (
    <section className="flex flex-col gap-6">
      <Link href="/doctors" className="w-fit text-sm font-medium text-primary underline-offset-4 hover:underline">
        {t('back')}
      </Link>
      {/* Doctor header from the Figma doctor page: round photo placeholder (initial), name, specialty pill. */}
      <div className="flex items-center gap-5 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
        <div
          aria-hidden="true"
          className="flex size-20 shrink-0 items-center justify-center rounded-full bg-accent text-2xl font-semibold text-primary sm:size-24"
        >
          {doctor.fullName.trim().charAt(0)}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="truncate text-2xl font-semibold text-navy sm:text-3xl">{doctor.fullName}</h1>
          {specialty && (
            <span className="w-fit rounded-full bg-accent px-3 py-1 text-sm font-semibold text-accent-foreground">
              {specialty}
            </span>
          )}
        </div>
      </div>
      {doctor.bookable ? (
        <DoctorCalendar doctor={doctor} />
      ) : (
        <p className="text-muted-foreground">{t('notBookable')}</p>
      )}
    </section>
  );
}
