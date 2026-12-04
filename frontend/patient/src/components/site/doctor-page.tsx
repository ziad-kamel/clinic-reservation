'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiFetch, CLINIC_ID } from '@/lib/api';
import { Link } from '@/i18n/navigation';
import { DoctorCalendar } from './doctor-calendar';
import type { Doctor } from './doctor-browse';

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
    return <p className="text-muted-foreground">{t('loading')}</p>;
  }
  if (doctor === null) {
    return <p role="alert" className="text-destructive">{t('errors.notFound')}</p>;
  }

  const specialty = doctor.specialty ? (locale === 'ar' ? doctor.specialty.nameAr : doctor.specialty.nameEn) : null;

  return (
    <section className="flex flex-col gap-6">
      <Link href="/doctors" className="text-sm text-primary underline-offset-4 hover:underline">
        {t('back')}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">{doctor.fullName}</h1>
        {specialty && <p className="text-muted-foreground">{specialty}</p>}
      </div>
      {doctor.bookable ? (
        <DoctorCalendar doctor={doctor} />
      ) : (
        <p className="text-muted-foreground">{t('notBookable')}</p>
      )}
    </section>
  );
}
