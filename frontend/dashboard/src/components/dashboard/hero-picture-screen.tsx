'use client';

import { SectionTitle } from '@/components/dashboard/section-title';
import { ImageIcon } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, apiUpload, ApiError, CLINIC_ID } from '@/lib/api';

type HeroPicture = { url: string | null };

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** The manager uploads one picture for the whole clinic. It shows at the top of the patient home (card 1). */
export function HeroPictureScreen() {
  const t = useTranslations('heroPicture');
  const [picture, setPicture] = useState<HeroPicture | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiFetch<HeroPicture>(`/clinic/hero?clinicId=${CLINIC_ID}`)
      .then(setPicture)
      .catch(() => setLoadError(t('errors.load')));
  }, [t]);

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    setSaved(false);
    setFormError(null);
    if (!next) {
      setFile(null);
      return;
    }
    if (!IMAGE_TYPES.includes(next.type)) {
      setFormError(t('errors.type'));
      setFile(null);
      return;
    }
    if (next.size > MAX_IMAGE_BYTES) {
      setFormError(t('errors.size'));
      setFile(null);
      return;
    }
    setFile(next);
  }

  async function removePicture() {
    setFormError(null);
    setSaved(false);
    setBusy(true);
    try {
      const updated = await apiFetch<HeroPicture>('/manager/clinic/hero', { method: 'DELETE' });
      setPicture(updated);
      setRemoved(true);
    } catch {
      setFormError(t('errors.remove'));
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) {
      setFormError(t('errors.required'));
      return;
    }
    const body = new FormData();
    body.append('image', file);
    setFormError(null);
    setSaved(false);
    setBusy(true);
    try {
      const updated = await apiUpload<HeroPicture>('/manager/clinic/hero', body, 'PUT');
      setPicture(updated);
      setFile(null);
      setSaved(true);
      setRemoved(false);
      event.currentTarget.reset();
    } catch (err) {
      const message = err instanceof ApiError && err.serverMessage ? err.serverMessage : null;
      setFormError(message ?? t('errors.save'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-6">
      <div>
        <SectionTitle as="h1" icon={ImageIcon}>{t('title')}</SectionTitle>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">{t('currentTitle')}</h2>
        {picture === null && !loadError ? (
          <p className="text-sm text-muted-foreground">{t('loading')}</p>
        ) : picture?.url ? (
          <img
            src={picture.url}
            alt={t('currentAlt')}
            className="max-h-64 w-full max-w-xl rounded-2xl border object-cover"
          />
        ) : (
          <p className="text-sm text-muted-foreground">{t('none')}</p>
        )}
        {picture?.url && (
          <div>
            <Button type="button" variant="outline" disabled={busy} onClick={removePicture}>
              {busy ? t('removing') : t('remove')}
            </Button>
          </div>
        )}
        {removed && (
          <p role="status" className="text-sm text-muted-foreground">
            {t('removed')}
          </p>
        )}
      </div>

      <form onSubmit={onSubmit} className="flex max-w-xl flex-col gap-3">
        <h2 className="text-lg font-medium">{t('uploadTitle')}</h2>
        <label className="flex flex-col gap-2 text-sm">
          <span>{t('chooseLabel')}</span>
          <input
            type="file"
            name="image"
            accept="image/jpeg,image/png,image/webp"
            onChange={onFileChange}
            className="text-sm"
          />
        </label>
        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}
        {saved && (
          <p role="status" className="text-sm text-muted-foreground">
            {t('saved')}
          </p>
        )}
        <div>
          <Button type="submit" disabled={busy || !file}>
            {busy ? t('uploading') : t('upload')}
          </Button>
        </div>
      </form>
    </section>
  );
}
