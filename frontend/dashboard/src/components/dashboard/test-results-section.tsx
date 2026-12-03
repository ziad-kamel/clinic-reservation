'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';

type Result = {
  id: string;
  fileName: string;
  sizeBytes: number;
  appointmentId: string | null;
  createdAt: string;
};

// Test results for one patient, for the desk: view and open through short-lived links (card 3.4).
// Staff cannot upload (D-216); doctors upload from their patient record (card 11.4).
export function TestResultsSection({ patientId }: Readonly<{ patientId: string }>) {
  const t = useTranslations('patients.results');
  const locale = useLocale();
  const [results, setResults] = useState<Result[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await apiFetch<{ items: Result[] }>(`/staff/patients/${patientId}/test-results`);
      setResults(list.items);
    } catch {
      setError(t('errors.load'));
    }
  }, [patientId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  function explain(err: unknown): string {
    if (err instanceof ApiError) {
      if (err.status === 403) return t('errors.forbidden');
      if (err.status === 404) return t('errors.notFound');
      if (err.status === 503) return t('errors.storage');
    }
    return t('errors.network');
  }

  async function onOpen(id: string) {
    setError(null);
    setBusy(id);
    // Open the tab now, while the click is still a user action, then point it at the link.
    const tab = window.open('', '_blank');
    if (tab) tab.opener = null;
    try {
      const res = await apiFetch<{ url: string }>(`/staff/test-results/${id}/signed-url`);
      if (tab) {
        tab.location.href = res.url;
      } else {
        window.location.href = res.url;
      }
    } catch (err) {
      tab?.close();
      setError(explain(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      aria-labelledby="results-title"
      className="flex flex-col gap-6 rounded-lg border bg-card p-6"
    >
      <h2 id="results-title" className="text-lg font-medium">
        {t('title')}
      </h2>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-3">
        <h3 className="font-medium">{t('list.title')}</h3>
        {results && results.length === 0 && (
          <p className="text-sm text-muted-foreground">{t('list.empty')}</p>
        )}
        {results && results.length > 0 && (
          <ul className="divide-y text-sm">
            {results.map((result) => (
              <li
                key={result.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <span>
                  <span className="font-medium">{result.fileName}</span>{' '}
                  <span className="text-muted-foreground">
                    {new Date(result.createdAt).toLocaleDateString(
                      locale === 'ar' ? 'ar-EG' : 'en-GB',
                      { timeZone: 'Africa/Cairo' },
                    )}
                  </span>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy === result.id}
                  onClick={() => onOpen(result.id)}
                >
                  {t('list.open')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
