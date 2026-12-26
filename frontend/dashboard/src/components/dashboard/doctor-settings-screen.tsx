'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiFetch } from '@/lib/api';
import { ProfileScreen } from './profile-screen';
import { ScheduleScreen } from './schedule-screen';

type DoctorItem = {
  id: string;
  userId: string;
  fullName: string;
  specialty: { nameAr: string; nameEn: string } | null;
};

// The super admin's edit control over each doctor (D-366): visit price, slot length, consultation price,
// working hours and time off. The doctor is picked first; the same screens the doctor uses then edit that doctor.
export function DoctorSettingsScreen() {
  const t = useTranslations('doctorSettings');
  const locale = useLocale();
  const [doctors, setDoctors] = useState<DoctorItem[] | null>(null);
  const [selected, setSelected] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<{ items: DoctorItem[] }>('/admin/doctors')
      .then((data) => {
        if (!active) return;
        setDoctors(data.items);
        setSelected(data.items[0]?.userId ?? '');
      })
      .catch(() => {
        if (active) setLoadError(t('errors.load'));
      });
    return () => {
      active = false;
    };
  }, [t]);

  return (
    <section className="grid gap-6">
      <header className="grid gap-1">
        <h1 className="text-2xl font-semibold text-navy">{t('title')}</h1>
        <p className="text-sm text-muted-foreground">{t('intro')}</p>
      </header>

      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      )}

      {doctors && doctors.length === 0 && <p className="text-sm text-muted-foreground">{t('empty')}</p>}

      {doctors && doctors.length > 0 && (
        <label className="flex max-w-md flex-col gap-1 text-sm">
          {t('pick')}
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
          >
            {doctors.map((doctor) => (
              <option key={doctor.userId} value={doctor.userId}>
                {doctor.specialty
                  ? `${doctor.fullName} · ${locale === 'ar' ? doctor.specialty.nameAr : doctor.specialty.nameEn}`
                  : doctor.fullName}
              </option>
            ))}
          </select>
        </label>
      )}

      {selected && (
        <>
          <ProfileScreen key={`profile-${selected}`} doctorUserId={selected} />
          <ScheduleScreen key={`schedule-${selected}`} doctorUserId={selected} />
        </>
      )}
    </section>
  );
}
