'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';

// Shape returned by GET /staff/patients. Identity and type only (FR-S5).
export type PatientSummary = {
  id: string;
  fullName: string;
  phone: string;
  patientType: {
    id: string;
    code: string;
    nameAr: string;
    nameEn: string;
    discountPercent: number;
  };
};

export function PatientsScreen() {
  const t = useTranslations('patients');
  const locale = useLocale();
  const [results, setResults] = useState<PatientSummary[] | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = query.trim();
    if (q.length < 2) {
      setError(t('errors.tooShort'));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ items: PatientSummary[] }>(
        `/staff/patients?q=${encodeURIComponent(q)}`,
      );
      setResults(res.items);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 403 ? t('errors.forbidden') : t('errors.network'),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      <form onSubmit={onSearch} role="search" className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm">
          {t('search.label')}
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('search.placeholder')}
            maxLength={100}
            className="rounded-md border border-input bg-background px-3 py-2"
          />
        </label>
        <Button type="submit" disabled={busy}>
          {busy ? t('search.searching') : t('search.submit')}
        </Button>
      </form>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {results && results.length === 0 && (
        <p className="text-muted-foreground">{t('results.empty')}</p>
      )}

      {results && results.length > 0 && (
        <ul className="divide-y rounded-lg border bg-card">
          {results.map((patient) => (
            <li key={patient.id}>
              <Link
                href={`/patients/${patient.id}`}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-muted"
              >
                <span className="font-medium">{patient.fullName}</span>
                <span className="text-sm text-muted-foreground" dir="ltr">
                  {patient.phone}
                </span>
                <span className="text-sm">
                  {locale === 'ar' ? patient.patientType.nameAr : patient.patientType.nameEn}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
