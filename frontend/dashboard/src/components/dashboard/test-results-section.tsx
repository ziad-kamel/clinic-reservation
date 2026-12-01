'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, apiUpload, ApiError } from '@/lib/api';

type Result = {
  id: string;
  fileName: string;
  sizeBytes: number;
  appointmentId: string | null;
  createdAt: string;
};
type Visit = { id: string; startsAt: string; status: string; doctorName: string };

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = 'application/pdf,image/jpeg,image/png';

// Test results for one patient: upload (optionally linked to a visit) and opening through short-lived links (card 3.4).
export function TestResultsSection({ patientId }: Readonly<{ patientId: string }>) {
  const t = useTranslations('patients.results');
  const locale = useLocale();
  const [results, setResults] = useState<Result[] | null>(null);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [list, visitList] = await Promise.all([
        apiFetch<{ items: Result[] }>(`/staff/patients/${patientId}/test-results`),
        apiFetch<{ items: Visit[] }>(`/staff/patients/${patientId}/appointments`),
      ]);
      setResults(list.items);
      setVisits(visitList.items);
    } catch {
      setError(t('errors.load'));
    }
  }, [patientId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  function explain(err: unknown): string {
    if (err instanceof ApiError) {
      if (err.status === 400) return t('errors.invalid');
      if (err.status === 413) return t('errors.tooLarge');
      if (err.status === 403) return t('errors.forbidden');
      if (err.status === 404) return t('errors.notFound');
      if (err.status === 503) return t('errors.storage');
    }
    return t('errors.network');
  }

  async function onUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get('file');
    setError(null);
    setNotice(null);
    if (!(file instanceof File) || file.size === 0) {
      setError(t('errors.noFile'));
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(t('errors.tooLarge'));
      return;
    }
    const body = new FormData();
    body.append('patientId', patientId);
    const visit = String(data.get('appointmentId') ?? '');
    if (visit) body.append('appointmentId', visit);
    body.append('file', file);

    setBusy('upload');
    try {
      await apiUpload('/staff/test-results', body);
      form.reset();
      setNotice(t('uploaded'));
      await load();
    } catch (err) {
      setError(explain(err));
    } finally {
      setBusy(null);
    }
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

  const visitLabel = (visit: Visit) =>
    `${new Date(visit.startsAt).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo' })} · ${visit.doctorName}`;

  return (
    <section
      aria-labelledby="results-title"
      className="flex flex-col gap-6 rounded-lg border bg-card p-6"
    >
      <h2 id="results-title" className="text-lg font-medium">
        {t('title')}
      </h2>

      {notice && (
        <p role="status" className="text-sm">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <form onSubmit={onUpload} className="grid gap-4 sm:grid-cols-2">
        <h3 className="font-medium sm:col-span-2">{t('upload.title')}</h3>
        <label className="flex flex-col gap-1 text-sm">
          {t('upload.file')}
          <input name="file" type="file" accept={ACCEPT} required className="text-sm" />
          <span className="text-xs text-muted-foreground">{t('upload.hint')}</span>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('upload.visit')}
          <select
            name="appointmentId"
            defaultValue=""
            className="rounded-md border border-input bg-background px-3 py-2"
          >
            <option value="">{t('upload.noVisit')}</option>
            {visits.map((visit) => (
              <option key={visit.id} value={visit.id}>
                {visitLabel(visit)}
              </option>
            ))}
          </select>
        </label>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={busy === 'upload'}>
            {busy === 'upload' ? t('upload.uploading') : t('upload.submit')}
          </Button>
        </div>
      </form>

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
