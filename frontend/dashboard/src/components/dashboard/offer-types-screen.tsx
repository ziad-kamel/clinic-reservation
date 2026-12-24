'use client';

import { SectionTitle } from '@/components/dashboard/section-title';
import { Tag } from 'lucide-react';
import { ListRowsSkeleton } from './loading-shapes';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';

/** An offer type (card 3). A type with a specialization is a doctor visit offer; one without is a general offer. */
type OfferType = {
  id: string;
  nameAr: string;
  nameEn: string;
  specialtyId: string | null;
  specialtyNameAr: string | null;
  specialtyNameEn: string | null;
  targetType: 'appointment' | 'general';
  bookNow: boolean;
  discountMode: 'percent' | 'amount';
};

type Specialty = { id: string; nameAr: string; nameEn: string };

type Draft = {
  nameAr: string;
  nameEn: string;
  specialtyId: string;
  bookNow: boolean;
  discountMode: 'percent' | 'amount';
};

const EMPTY_DRAFT: Draft = { nameAr: '', nameEn: '', specialtyId: '', bookNow: true, discountMode: 'percent' };

const INPUT = 'h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none';

/**
 * The offer types the offers page picks from (card 3, ziad 24 Dec). The marketer adds, edits and removes them here.
 * Each type has one specialization, or none for a general type. Book now is a toggle for a doctor visit type.
 */
export function OfferTypesScreen() {
  const t = useTranslations('offerTypes');
  const locale = useLocale();
  const [items, setItems] = useState<OfferType[] | null>(null);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [formKey, setFormKey] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: OfferType[]; specialties: Specialty[] }>('/marketer/offer-types');
      setItems(res.items);
      setSpecialties(res.specialties);
      setLoadError(null);
    } catch {
      setLoadError(t('errors.load'));
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  function resetForm() {
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setFormError(null);
    setFormKey((k) => k + 1);
  }

  function startEdit(type: OfferType) {
    setFormError(null);
    setConfirmId(null);
    setEditingId(type.id);
    setDraft({
      nameAr: type.nameAr,
      nameEn: type.nameEn,
      specialtyId: type.specialtyId ?? '',
      bookNow: type.bookNow,
      discountMode: type.discountMode,
    });
    setFormKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // The server's message is shown when it has one. A 404 on save means the request never reached the route.
  function explain(err: unknown, context: 'save' | 'action'): string {
    if (err instanceof ApiError) {
      if (err.serverMessage) return err.serverMessage;
      if (err.status === 400) return t('errors.invalid');
      if (err.status === 409) return t('errors.conflict');
      if (err.status === 404) return context === 'save' ? t('errors.saveMissing') : t('errors.notFound');
      if (err.status === 403) return t('errors.forbidden');
    }
    return t('errors.network');
  }

  function specialtyName(s: Specialty): string {
    return locale === 'ar' ? s.nameAr : s.nameEn;
  }

  function typeLabel(type: OfferType): string {
    if (type.targetType === 'general') return t('kind.general');
    const name = locale === 'ar' ? type.specialtyNameAr : type.specialtyNameEn;
    return `${t('kind.doctor')} · ${name ?? ''}`;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = {
      nameAr: draft.nameAr.trim(),
      nameEn: draft.nameEn.trim(),
      specialtyId: draft.specialtyId === '' ? null : draft.specialtyId,
      bookNow: draft.bookNow,
      discountMode: draft.discountMode,
    };
    setFormError(null);
    setBusy('save');
    try {
      if (editingId) {
        await apiFetch(`/marketer/offer-types/${editingId}`, { method: 'PUT', body });
      } else {
        await apiFetch('/marketer/offer-types', { method: 'POST', body });
      }
      resetForm();
      await load();
    } catch (err) {
      setFormError(explain(err, 'save'));
    } finally {
      setBusy(null);
    }
  }

  async function remove(id: string) {
    setLoadError(null);
    setBusy(id);
    try {
      await apiFetch(`/marketer/offer-types/${id}`, { method: 'DELETE' });
      setConfirmId(null);
      if (editingId === id) resetForm();
      await load();
    } catch (err) {
      setLoadError(explain(err, 'action'));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="flex flex-col gap-8">
      <div>
        <SectionTitle as="h1" icon={Tag}>{t('title')}</SectionTitle>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      <form key={formKey} onSubmit={onSubmit} className="grid gap-4 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5 sm:grid-cols-2">
        <h2 className="text-lg font-semibold text-navy sm:col-span-2">{editingId ? t('editTitle') : t('newTitle')}</h2>

        <label className="flex flex-col gap-1 text-sm">
          {t('fields.nameEn')}
          <input required dir="ltr" maxLength={80} defaultValue={draft.nameEn} onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })} className={INPUT} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.nameAr')}
          <input required maxLength={80} defaultValue={draft.nameAr} onChange={(e) => setDraft({ ...draft, nameAr: e.target.value })} className={INPUT} />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          {t('fields.specialty')}
          <select
            value={draft.specialtyId}
            // A doctor visit type turns Book now on by default; a general type turns it off. Either can be changed.
            onChange={(e) => setDraft({ ...draft, specialtyId: e.target.value, bookNow: e.target.value !== '' })}
            className={INPUT}
          >
            <option value="">{t('general')}</option>
            {specialties.map((s) => (
              <option key={s.id} value={s.id}>
                {specialtyName(s)}
              </option>
            ))}
          </select>
        </label>
        {draft.specialtyId !== '' && (
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            {t('fields.discountMode')}
            <select
              value={draft.discountMode}
              onChange={(e) => setDraft({ ...draft, discountMode: e.target.value === 'amount' ? 'amount' : 'percent' })}
              className={INPUT}
            >
              <option value="percent">{t('discountMode.percent')}</option>
              <option value="amount">{t('discountMode.amount')}</option>
            </select>
            <span className="text-xs text-muted-foreground">{t('discountModeHint')}</span>
          </label>
        )}
        <div className="flex flex-col gap-1 text-sm sm:col-span-2">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={draft.bookNow}
              onChange={(e) => setDraft({ ...draft, bookNow: e.target.checked })}
            />
            {t('fields.bookNow')}
          </label>
          <span className="text-xs text-muted-foreground">{t('bookNowHint')}</span>
        </div>

        {formError && (
          <p role="alert" className="text-sm text-destructive sm:col-span-2">
            {formError}
          </p>
        )}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" disabled={busy === 'save'}>
            {busy === 'save' ? t('saving') : editingId ? t('save') : t('create')}
          </Button>
          {editingId && (
            <Button type="button" variant="outline" onClick={resetForm}>
              {t('cancel')}
            </Button>
          )}
        </div>
      </form>

      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      )}
      {items === null && !loadError && <ListRowsSkeleton label={t('loading')} count={3} />}
      {items && items.length === 0 && <p className="text-muted-foreground">{t('empty')}</p>}

      {items && items.length > 0 && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">{t('removeHint')}</p>
          <ul className="grid gap-3">
            {items.map((type) => (
              <li key={type.id} className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-5 shadow-sm shadow-navy/5">
                <div className="min-w-0 flex-1">
                  <p className="font-medium" dir="ltr">
                    {type.nameEn}
                  </p>
                  <p dir="rtl">{type.nameAr}</p>
                  <p className="text-sm text-muted-foreground">
                    {typeLabel(type)}
                    {type.targetType === 'appointment' && ` · ${t(`discountMode.${type.discountMode}`)}`}
                    {` · ${type.bookNow ? t('bookNowOn') : t('bookNowOff')}`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => startEdit(type)}>
                    {t('edit')}
                  </Button>
                  {confirmId === type.id ? (
                    <Button size="sm" variant="destructive" disabled={busy === type.id} onClick={() => remove(type.id)}>
                      {t('confirmRemove')}
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setConfirmId(type.id)}>
                      {t('remove')}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
