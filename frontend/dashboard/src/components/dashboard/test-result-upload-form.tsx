'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiUpload, ApiError } from '@/lib/api';

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = 'application/pdf,image/jpeg,image/png';

// Upload of a test result from the doctor's patient record (card 11.4, D-224). Staff do not see this form (D-216).
// The visit is optional. The list of visits comes from the record the doctor already has open.
export function TestResultUploadForm({
  patientId,
  visits,
  onUploaded,
}: Readonly<{
  patientId: string;
  visits: { id: string; label: string }[];
  onUploaded: () => void;
}>) {
  const t = useTranslations('patients.results');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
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

    setBusy(true);
    try {
      await apiUpload('/doctor/test-results', body);
      form.reset();
      setNotice(t('uploaded'));
      onUploaded();
    } catch (err) {
      setError(explain(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 rounded-lg border bg-card p-5 text-sm sm:grid-cols-2">
      <h3 className="font-medium sm:col-span-2">{t('upload.title')}</h3>
      {notice && (
        <p role="status" className="sm:col-span-2">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="text-destructive sm:col-span-2">
          {error}
        </p>
      )}
      <label className="flex flex-col gap-1">
        {t('upload.file')}
        <input name="file" type="file" accept={ACCEPT} required className="text-sm" />
        <span className="text-xs text-muted-foreground">{t('upload.hint')}</span>
      </label>
      <label className="flex flex-col gap-1">
        {t('upload.visit')}
        <select name="appointmentId" defaultValue="" className="rounded-md border border-input bg-background px-3 py-2">
          <option value="">{t('upload.noVisit')}</option>
          {visits.map((visit) => (
            <option key={visit.id} value={visit.id}>
              {visit.label}
            </option>
          ))}
        </select>
      </label>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={busy}>
          {busy ? t('upload.uploading') : t('upload.submit')}
        </Button>
      </div>
    </form>
  );
}
