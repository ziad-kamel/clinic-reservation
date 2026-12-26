'use client';

import { SectionTitle } from '@/components/dashboard/section-title';
import { Type } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiFetch, ApiError, CLINIC_ID } from '@/lib/api';

type HeroText = { ar: string | null; en: string | null; color: string | null };

const MAX_LENGTH = 120;
const HEX_COLOUR = /^#[0-9a-fA-F]{6}$/;
// The accent colour of the built-in text on the patient home (teal on the colour background).
const ACCENT = '#40e0d0';

// Same split as the patient home: words between *stars* show in the accent colour (D-356).
function Preview({ text, color }: { text: string; color: string }) {
  return (
    <p className="text-2xl font-semibold leading-snug" style={{ color }}>
      {text.split(/\*([^*]+)\*/).map((part, index) =>
        index % 2 === 1 ? (
          <span key={index} style={{ color: ACCENT }}>
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </p>
  );
}

/** The manager edits the patient home hero text in Arabic and English, and its colour (card 1, D-356, D-357). */
export function HeroTextScreen() {
  const t = useTranslations('heroText');
  const [loaded, setLoaded] = useState(false);
  const [textAr, setTextAr] = useState('');
  const [textEn, setTextEn] = useState('');
  const [color, setColor] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiFetch<HeroText>(`/clinic/hero-text?clinicId=${CLINIC_ID}`)
      .then((current) => {
        setTextAr(current.ar ?? '');
        setTextEn(current.en ?? '');
        setColor(current.color);
        setLoaded(true);
      })
      .catch(() => setLoadError(t('errors.load')));
  }, [t]);

  function checkLine(value: string): string | null {
    const text = value.trim();
    if (text.length > MAX_LENGTH) return t('errors.tooLong');
    if (/[\r\n]/.test(text)) return t('errors.oneLine');
    return null;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const arError = checkLine(textAr);
    const enError = checkLine(textEn);
    if (arError || enError) {
      setFormError(arError ?? enError);
      return;
    }
    if (color && !HEX_COLOUR.test(color)) {
      setFormError(t('errors.color'));
      return;
    }
    setFormError(null);
    setBusy(true);
    try {
      const updated = await apiFetch<HeroText>('/manager/clinic/hero-text', {
        method: 'PUT',
        body: { textAr, textEn, color },
      });
      setTextAr(updated.ar ?? '');
      setTextEn(updated.en ?? '');
      setColor(updated.color);
      setSaved(true);
    } catch (err) {
      const message = err instanceof ApiError && err.serverMessage ? err.serverMessage : null;
      setFormError(message ?? t('errors.save'));
    } finally {
      setBusy(false);
    }
  }

  const previewColor = color ?? '#ffffff';

  return (
    <section className="flex flex-col gap-6">
      <div>
        <SectionTitle as="h1" icon={Type}>
          {t('title')}
        </SectionTitle>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      )}

      {!loaded && !loadError ? (
        <p className="text-sm text-muted-foreground">{t('loading')}</p>
      ) : (
        <form onSubmit={onSubmit} className="flex max-w-xl flex-col gap-5">
          <label className="flex flex-col gap-2 text-sm">
            <span className="font-medium">{t('textAr')}</span>
            <Input
              dir="rtl"
              value={textAr}
              maxLength={MAX_LENGTH * 2}
              onChange={(event) => {
                setSaved(false);
                setTextAr(event.target.value);
              }}
            />
            <span className="text-muted-foreground">{t('hint')}</span>
          </label>

          <label className="flex flex-col gap-2 text-sm">
            <span className="font-medium">{t('textEn')}</span>
            <Input
              value={textEn}
              maxLength={MAX_LENGTH * 2}
              onChange={(event) => {
                setSaved(false);
                setTextEn(event.target.value);
              }}
            />
            <span className="text-muted-foreground">{t('hint')}</span>
          </label>

          <div className="flex flex-col gap-2 text-sm">
            <span className="font-medium">{t('colorTitle')}</span>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="color"
                aria-label={t('colorTitle')}
                value={previewColor}
                onChange={(event) => {
                  setSaved(false);
                  setColor(event.target.value);
                }}
                className="h-11 w-16 cursor-pointer rounded-xl border bg-card p-1"
              />
              <span className="text-muted-foreground">{color ?? t('colorDefault')}</span>
              {color && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setSaved(false);
                    setColor(null);
                  }}
                >
                  {t('useDefaultColor')}
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 text-sm">
            <span className="font-medium">{t('previewTitle')}</span>
            <div dir="auto" className="flex flex-col gap-3 rounded-2xl bg-navy p-6 text-start">
              <Preview text={textAr.trim() || t('previewEmptyAr')} color={previewColor} />
              <Preview text={textEn.trim() || t('previewEmptyEn')} color={previewColor} />
            </div>
          </div>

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
            <Button type="submit" disabled={busy || !loaded}>
              {busy ? t('saving') : t('save')}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
