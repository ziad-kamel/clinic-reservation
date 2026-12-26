'use client';

import { DetailSkeleton } from './loading-shapes';
import { useEffect, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, apiUpload, ApiError } from '@/lib/api';

type Specialty = { id: string; nameAr: string; nameEn: string };

type DoctorProfile = {
  fullName: string;
  email: string;
  specialty: Specialty | null;
  price: number | null;
  consultationPrice: number | null;
  photoUrl: string | null;
  slotMinutes: number | null;
};

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

// The doctor's own profile: price and slot length (D-41). The specialty is set by an admin.
// A super admin passes the doctor's user id to edit another doctor's price and slot (D-366).
// The photo is the doctor's own, so it is left out for the super admin.
export function ProfileScreen({ doctorUserId }: { doctorUserId?: string } = {}) {
  const t = useTranslations('profile');
  const profilePath = doctorUserId ? `/admin/doctors/${doctorUserId}/profile` : '/doctor/profile';
  const locale = useLocale();
  const [profile, setProfile] = useState<DoctorProfile | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [price, setPrice] = useState('');
  const [consultation, setConsultation] = useState('');
  const [slot, setSlot] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoSaved, setPhotoSaved] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<DoctorProfile>(profilePath)
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setPrice(data.price === null ? '' : String(data.price));
        setConsultation(data.consultationPrice === null ? '' : String(data.consultationPrice));
        setSlot(data.slotMinutes === null ? '' : String(data.slotMinutes));
      })
      .catch(() => {
        if (active) setLoadError(t('errors.load'));
      });
    return () => {
      active = false;
    };
  }, [t, profilePath]);

  async function onSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSaved(false);
    setBusy(true);
    try {
      const updated = await apiFetch<DoctorProfile>(profilePath, {
        method: 'PUT',
        body: {
          price: Number(price),
          slotMinutes: Number(slot),
          consultationPrice: consultation.trim() === '' ? null : Number(consultation),
        },
      });
      setProfile(updated);
      setSaved(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setFormError(consultation.trim() !== '' && Number(consultation) <= 0 ? t('errors.consultationInvalid') : t('errors.invalid'));
      } else {
        setFormError(t('errors.network'));
      }
    } finally {
      setBusy(false);
    }
  }

  async function onUploadPhoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!photo) return;
    setPhotoError(null);
    setPhotoSaved(false);
    if (!PHOTO_TYPES.includes(photo.type) || photo.size > PHOTO_MAX_BYTES) {
      setPhotoError(t('errors.photo'));
      return;
    }
    setPhotoBusy(true);
    try {
      const form = new FormData();
      form.append('photo', photo);
      const updated = await apiUpload<DoctorProfile>('/doctor/profile/photo', form);
      setProfile(updated);
      setPhotoSaved(true);
      setPhoto(null);
    } catch (err) {
      setPhotoError(err instanceof ApiError && err.status === 400 ? t('errors.photo') : t('errors.network'));
    } finally {
      setPhotoBusy(false);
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
    return <DetailSkeleton label={t('loading')} fields={4} />;
  }

  const specialtyName = profile.specialty ? (locale === 'ar' ? profile.specialty.nameAr : profile.specialty.nameEn) : null;

  return (
    <section className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-navy">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      <dl className="grid gap-4 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">{t('fields.fullName')}</dt>
          <dd>{profile.fullName}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('fields.specialty')}</dt>
          <dd>{specialtyName ?? t('noSpecialty')}</dd>
        </div>
      </dl>

      <form onSubmit={onSave} className="grid gap-4 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5 sm:grid-cols-2">
        <h2 className="text-lg font-semibold text-navy sm:col-span-2">{t('pricingTitle')}</h2>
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
            className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.consultationPrice')}
          <input
            type="number"
            dir="ltr"
            min={0.01}
            step="0.01"
            value={consultation}
            onChange={(e) => setConsultation(e.target.value)}
            className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
          />
          <span className="text-xs text-muted-foreground">{t('consultationHint')}</span>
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
            className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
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

      {!doctorUserId && (
        <form onSubmit={onUploadPhoto} className="grid gap-4 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5">
          <h2 className="text-lg font-semibold text-navy">{t('photoTitle')}</h2>
          {profile.photoUrl && (
            <img src={profile.photoUrl} alt="" className="h-24 w-24 rounded-full object-cover" />
          )}
          <label className="flex flex-col gap-1 text-sm">
            {t('photoChoose')}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
              className="text-sm"
            />
            <span className="text-xs text-muted-foreground">{t('photoHint')}</span>
          </label>
          <div className="flex flex-col gap-2">
            <Button type="submit" disabled={photoBusy || !photo} className="w-fit">
              {photoBusy ? t('saving') : t('photoSave')}
            </Button>
            {photoSaved && (
              <p role="status" className="text-sm text-muted-foreground">
                {t('photoSaved')}
              </p>
            )}
            {photoError && (
              <p role="alert" className="text-sm text-destructive">
                {photoError}
              </p>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
