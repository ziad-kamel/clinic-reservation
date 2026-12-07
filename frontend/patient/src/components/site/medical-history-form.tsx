'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';
import { Link } from '@/i18n/navigation';
import { FormFieldsSkeleton } from './loading-shapes';

const SECTION_KEYS = ['allergies', 'chronicConditions', 'currentMedications', 'pastSurgeries', 'notes'] as const;
type SectionKey = (typeof SECTION_KEYS)[number];

type Current = {
  version: number;
  savedAt: string | null;
  content: Record<SectionKey, string>;
};

// The patient's own medical history. Each save becomes a new version (card 2.2, D-154).
export function MedicalHistoryForm() {
  const t = useTranslations('medicalHistory');
  const format = useFormatter();
  const [current, setCurrent] = useState<Current | null>(null);
  const [draft, setDraft] = useState<Record<SectionKey, string>>({
    allergies: '',
    chronicConditions: '',
    currentMedications: '',
    pastSurgeries: '',
    notes: '',
  });
  const [loadError, setLoadError] = useState<'signin' | 'load' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<Current>('/me/medical-history')
      .then((data) => {
        if (!active) return;
        setCurrent(data);
        setDraft(data.content);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof ApiError && err.status === 401 ? 'signin' : 'load');
      });
    return () => {
      active = false;
    };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSaved(false);
    setBusy(true);
    try {
      const updated = await apiFetch<Current>('/me/medical-history', { method: 'PUT', body: draft });
      setCurrent(updated);
      setSaved(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setFormError(t('errors.conflict'));
      else setFormError(t('errors.network'));
    } finally {
      setBusy(false);
    }
  }

  if (loadError === 'signin') {
    return (
      <div className="flex flex-col gap-3">
        <p>{t('signInNeeded')}</p>
        <Link href="/login" className="text-primary underline-offset-4 hover:underline">
          {t('signIn')}
        </Link>
      </div>
    );
  }
  if (loadError === 'load') {
    return (
      <p role="alert" className="text-destructive">
        {t('errors.load')}
      </p>
    );
  }
  if (!current) {
    return <FormFieldsSkeleton label={t('loading')} />;
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {current.version === 0 || !current.savedAt
            ? t('neverSaved')
            : t('version', {
                version: current.version,
                date: format.dateTime(new Date(current.savedAt), { dateStyle: 'medium', timeStyle: 'short', hour12: true }),
              })}
        </p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-5 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
        {SECTION_KEYS.map((key) => (
          <label key={key} className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-navy">{t(`sections.${key}`)}</span>
            <textarea
              rows={3}
              maxLength={2000}
              value={draft[key]}
              onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
              className="rounded-xl border border-input bg-background px-3 py-2 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
            />
          </label>
        ))}
        <span className="text-xs text-muted-foreground">{t('hint')}</span>

        <div className="flex flex-col gap-2">
          <Button type="submit" disabled={busy} className="w-fit">
            {busy ? t('saving') : t('save')}
          </Button>
          {saved && (
            <p role="status" className="text-sm text-muted-foreground">
              {t('saved')}
            </p>
          )}
          {formError && (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
