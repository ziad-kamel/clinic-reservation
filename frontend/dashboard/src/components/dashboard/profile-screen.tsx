'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';

type Specialty = { id: string; nameAr: string; nameEn: string };

type DoctorProfile = {
  fullName: string;
  email: string;
  specialty: Specialty | null;
  price: number | null;
  slotMinutes: number | null;
};

// The doctor's own profile: price and slot length (D-41). The specialty is set by an admin.
export function ProfileScreen() {
  const t = useTranslations('profile');
  const locale = useLocale();
  const [profile, setProfile] = useState<DoctorProfile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [price, setPrice] = useState('');
  const [slot, setSlot] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<DoctorProfile>('/doctor/profile')
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setPrice(data.price === null ? '' : String(data.price));
        setSlot(data.slotMinutes === null ? '' : String(data.slotMinutes));
      })
      .catch(() => {
        if (active) setLoadError(t('errors.load'));
      });
    return () => {
      active = false;
    };
  }, [t]);

  async function onSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSaved(false);
    setBusy(true);
    try {
      const updated = await apiFetch<DoctorProfile>('/doctor/profile', {
        method: 'PUT',
        body: { price: Number(price), slotMinutes: Number(slot) },
      });
      setProfile(updated);
      setSaved(true);
    } catch (err) {
      setFormError(err instanceof ApiError && err.status === 400 ? t('errors.invalid') : t('errors.network'));
    } finally {
      setBusy(false);
    }
  }

  if (loadError) {
    return (
      <p role="alert" className="text-destructive">
        {loadError}
      </p>
    );
  }
  if (!profile) {
    return <p className="text-muted-foreground">{t('loading')}</p>;
  }

  const specialtyName = profile.specialty ? (locale === 'ar' ? profile.specialty.nameAr : profile.specialty.nameEn) : null;

  return (
    <section className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      <dl className="grid gap-4 rounded-lg border bg-card p-6 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">{t('fields.fullName')}</dt>
          <dd>{profile.fullName}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('fields.specialty')}</dt>
          <dd>{specialtyName ?? t('noSpecialty')}</dd>
        </div>
      </dl>

      <form onSubmit={onSave} className="grid gap-4 rounded-lg border bg-card p-6 sm:grid-cols-2">
        <h2 className="text-lg font-medium sm:col-span-2">{t('pricingTitle')}</h2>
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.price')}
          <input
            type="number"
            dir="ltr"
            required
            min={0.01}
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="rounded-md border border-input bg-background px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.slotMinutes')}
          <input
            type="number"
            dir="ltr"
            required
            min={5}
            max={120}
            step={1}
            value={slot}
            onChange={(e) => setSlot(e.target.value)}
            className="rounded-md border border-input bg-background px-3 py-2"
          />
          <span className="text-xs text-muted-foreground">{t('slotHint')}</span>
        </label>
        <div className="flex flex-col gap-2 sm:col-span-2">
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
