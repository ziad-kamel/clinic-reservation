'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiFetch } from '@/lib/api';

type PatientTypeOption = { id: string; code: string; nameAr: string; nameEn: string };

// One dropdown of patient types, "All types" by default (D-218). Used on the desk search and the patients page.
export function PatientTypeFilter({
  value,
  onChange,
}: Readonly<{ value: string; onChange: (id: string) => void }>) {
  const t = useTranslations('patients.typeFilter');
  const locale = useLocale();
  const [types, setTypes] = useState<PatientTypeOption[]>([]);

  useEffect(() => {
    apiFetch<PatientTypeOption[]>('/staff/patient-types')
      .then(setTypes)
      .catch(() => setTypes([]));
  }, []);

  return (
    <select
      aria-label={t('label')}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-md border border-input bg-background px-3 py-2 text-sm"
    >
      <option value="">{t('all')}</option>
      {types.map((type) => (
        <option key={type.id} value={type.id}>
          {locale === 'ar' ? type.nameAr : type.nameEn}
        </option>
      ))}
    </select>
  );
}
