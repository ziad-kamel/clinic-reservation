'use client';

import { DetailSkeleton } from './loading-shapes';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { apiBlob, apiFetch, ApiError } from '@/lib/api';

type Patient = { id: string; fullName: string; phone: string; gender: 'male' | 'female' | null };
type PastReport = {
  id: string;
  createdAt: string;
  publishedAt: string | null;
  tests: { nameAr: string; nameEn: string }[];
};
type PatientReports = { patient: Patient; items: PastReport[] };

// Past lab reports (card 12.9). Lab staff find a patient and print any published report again. Only published
// bookings are listed. The print uses the report endpoint from card 12.7, so a reprint matches the first print.
export function LabPastReportsScreen() {
  const t = useTranslations('labReports');
  const locale = useLocale();
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<Patient[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PatientReports | null>(null);
  const [loadingPatient, setLoadingPatient] = useState(false);
  const [patientError, setPatientError] = useState<string | null>(null);
  const [printingId, setPrintingId] = useState<string | null>(null);
  const [printError, setPrintError] = useState<string | null>(null);

  // Searches as the user types, after a short pause. A late answer for an older search is ignored.
  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setMatches([]);
      setSearchError(null);
      return;
    }
    let current = true;
    const timer = setTimeout(() => {
      apiFetch<{ items: Patient[] }>(`/lab/patients?q=${encodeURIComponent(text)}`)
        .then((res) => {
          if (!current) return;
          setMatches(res.items);
          setSearchError(null);
        })
        .catch(() => {
          if (current) setSearchError(t('errors.search'));
        });
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, t]);

  function choose(patient: Patient) {
    setSelected(null);
    setPatientError(null);
    setPrintError(null);
    setLoadingPatient(true);
    apiFetch<PatientReports>(`/lab/patients/${patient.id}/reports`)
      .then((res) => setSelected(res))
      .catch(() => setPatientError(t('errors.patient')))
      .finally(() => setLoadingPatient(false));
  }

  // Opens the printable report (card 12.7). The tab opens now, while the click is still a user action.
  async function print(id: string) {
    setPrintError(null);
    setPrintingId(id);
    const win = window.open('', '_blank');
    if (win) win.opener = null;
    try {
      const blob = await apiBlob(`/lab/bookings/${id}/report.pdf?locale=${locale === 'ar' ? 'ar' : 'en'}`);
      const url = URL.createObjectURL(blob);
      if (win) {
        win.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch (err) {
      win?.close();
      setPrintError(
        err instanceof ApiError && err.status === 503 ? t('errors.printUnavailable') : t('errors.print'),
      );
    } finally {
      setPrintingId(null);
    }
  }

  const when = (iso: string | null) =>
    iso
      ? new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium' }).format(new Date(iso))
      : '';
  const testName = (x: { nameAr: string; nameEn: string }) => (locale === 'ar' ? x.nameAr : x.nameEn);

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/lab" className="text-sm text-muted-foreground hover:underline">
          {t('back')}
        </Link>
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      <div className="flex flex-col gap-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('searchPlaceholder')}
          aria-label={t('searchPlaceholder')}
          className="rounded-md border bg-background px-3 py-2 text-sm"
        />
        {searchError && (
          <p role="alert" className="text-sm text-destructive">
            {searchError}
          </p>
        )}
        {matches.length > 0 && (
          <ul className="flex flex-col gap-2">
            {matches.map((patient) => (
              <li key={patient.id}>
                <button
                  type="button"
                  onClick={() => choose(patient)}
                  className="flex w-full justify-between rounded-md border bg-card px-4 py-2 text-start text-sm hover:bg-muted"
                >
                  <span className="font-medium">{patient.fullName}</span>
                  <span dir="ltr" className="text-muted-foreground">
                    {patient.phone}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {patientError && (
        <p role="alert" className="text-sm text-destructive">
          {patientError}
        </p>
      )}
      {loadingPatient && <DetailSkeleton label={t('loading')} fields={3} />}
      {printError && (
        <p role="alert" className="text-sm text-destructive">
          {printError}
        </p>
      )}

      {selected && (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">
            {selected.patient.fullName} · <span dir="ltr">{selected.patient.phone}</span>
          </h2>
          {selected.items.length === 0 && <p className="text-sm">{t('empty')}</p>}
          {selected.items.map((report) => (
            <div
              key={report.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-card px-4 py-3 text-sm"
            >
              <div className="flex flex-col gap-1">
                <span className="font-medium">{t('publishedOn', { date: when(report.publishedAt) })}</span>
                <span className="text-muted-foreground">
                  {report.tests.map(testName).join(' · ')}
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => print(report.id)}
                disabled={printingId !== null}
              >
                {printingId === report.id ? t('printing') : t('print')}
              </Button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
