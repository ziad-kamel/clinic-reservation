'use client';

import { SectionTitle } from '@/components/dashboard/section-title';
import { Users } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';
import { PatientTypeFilter } from '@/components/dashboard/patient-type-filter';
import { PatientContactButtons } from '@/components/dashboard/patient-contact-buttons';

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

// The patients page lists 10 per page, A to Z by name, with paging and search (D-217). Paging and search run on the server.
const PAGE_SIZE = 10;

type PatientPage = { items: PatientSummary[]; total: number; page: number; pageSize: number };

export function PatientsScreen() {
  const t = useTranslations('patients');
  const locale = useLocale();
  const [query, setQuery] = useState('');
  // The search term and page the list shows. Typing does not change the list until Search is pressed.
  const [applied, setApplied] = useState('');
  const [page, setPage] = useState(1);
  // The patient type filter, "All types" when empty (D-218). It combines with the search.
  const [typeId, setTypeId] = useState('');
  const [data, setData] = useState<PatientPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (term: string, type: string, pageNumber: number) => {
      setError(null);
      setBusy(true);
      const params = new URLSearchParams({ page: String(pageNumber), pageSize: String(PAGE_SIZE) });
      if (term) params.set('q', term);
      if (type) params.set('patientTypeId', type);
      try {
        setData(await apiFetch<PatientPage>(`/staff/patients?${params.toString()}`));
      } catch (err) {
        setError(
          err instanceof ApiError && err.status === 403 ? t('errors.forbidden') : t('errors.network'),
        );
      } finally {
        setBusy(false);
      }
    },
    [t],
  );

  useEffect(() => {
    void load(applied, typeId, page);
  }, [load, applied, typeId, page]);

  // A new filter starts again from the first page.
  function onTypeChange(id: string) {
    setPage(1);
    setTypeId(id);
  }

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = query.trim();
    // An empty box lists everyone. One letter is too short to search.
    if (q.length === 1) {
      setError(t('errors.tooShort'));
      return;
    }
    setPage(1);
    setApplied(q);
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <section className="flex flex-col gap-8">
      <div>
        <SectionTitle as="h1" icon={Users}>{t('title')}</SectionTitle>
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
            className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
          />
        </label>
        <PatientTypeFilter value={typeId} onChange={onTypeChange} />
        <Button type="submit" disabled={busy}>
          {busy ? t('search.searching') : t('search.submit')}
        </Button>
      </form>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {data && data.total > 0 && (
        <p className="text-sm text-muted-foreground">{t('pagination.total', { total: data.total })}</p>
      )}

      {data && data.total === 0 && (
        <p className="text-muted-foreground">{t('results.empty')}</p>
      )}

      {data && data.items.length > 0 && (
        <ul className="divide-y rounded-2xl border bg-card shadow-sm shadow-navy/5">
          {data.items.map((patient) => (
            <li key={patient.id} className="flex flex-wrap items-center gap-2 px-5 py-4 transition-colors hover:bg-accent">
              {/* The contact buttons sit beside the link, not inside it, so they are not nested in a link. */}
              <Link
                href={`/patients/${patient.id}`}
                className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2"
              >
                <span className="font-semibold text-navy">{patient.fullName}</span>
                <span className="text-sm text-muted-foreground" dir="ltr">
                  {patient.phone}
                </span>
                <span className="text-sm">
                  {locale === 'ar' ? patient.patientType.nameAr : patient.patientType.nameEn}
                </span>
              </Link>
              <PatientContactButtons name={patient.fullName} phone={patient.phone} />
            </li>
          ))}
        </ul>
      )}

      {data && data.total > PAGE_SIZE && (
        <nav aria-label={t('pagination.label')} className="flex items-center justify-between gap-3 text-sm">
          <Button variant="outline" size="sm" disabled={busy || page <= 1} onClick={() => setPage((n) => n - 1)}>
            {t('pagination.previous')}
          </Button>
          <span>{t('pagination.page', { page, pages })}</span>
          <Button variant="outline" size="sm" disabled={busy || page >= pages} onClick={() => setPage((n) => n + 1)}>
            {t('pagination.next')}
          </Button>
        </nav>
      )}
    </section>
  );
}
