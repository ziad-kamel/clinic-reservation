'use client';

import { SectionTitle } from '@/components/dashboard/section-title';
import { Tags } from 'lucide-react';
import { ListRowsSkeleton } from './loading-shapes';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';

export type OfferTypeKind = 'appointment' | 'medicine';

type Specialty = { id: string; nameAr: string; nameEn: string };

/** A kind of offer the marketer runs (card 3). Doctor visit types list the specialties they cover. */
export type OfferTypeOption = {
  id: string;
  kind: OfferTypeKind;
  nameAr: string;
  nameEn: string;
  infoAr: string;
  infoEn: string;
  bookNow: boolean;
  /** Doctor visit types: the marketer picks the specialty on each offer. */
  askSpecialty: boolean;
  specialties: Specialty[];
};

/** The name a type shows under, in the marketer's language. */
export function offerTypeLabel(type: OfferTypeOption, locale: string): string {
  return locale === 'ar' ? type.nameAr : type.nameEn;
}

/** The info a type shows, in the marketer's language. */
export function offerTypeInfo(type: OfferTypeOption, locale: string): string {
  return locale === 'ar' ? type.infoAr : type.infoEn;
}

type Draft = {
  kind: OfferTypeKind;
  nameAr: string;
  nameEn: string;
  infoAr: string;
  infoEn: string;
  specialtyIds: string[];
  bookNow: boolean;
  askSpecialty: boolean;
};

const EMPTY_DRAFT: Draft = {
  kind: 'appointment',
  nameAr: '',
  nameEn: '',
  infoAr: '',
  infoEn: '',
  specialtyIds: [],
  bookNow: true,
  askSpecialty: false,
};

const FIELD =
  'h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none';
const AREA =
  'rounded-xl border border-input bg-background px-3 py-2 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none';

export function OfferTypesScreen() {
  const t = useTranslations('offerTypes');
  const locale = useLocale();
  const [items, setItems] = useState<OfferTypeOption[] | null>(null);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<OfferTypeOption | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [formKey, setFormKey] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: OfferTypeOption[]; specialties: Specialty[] }>('/marketer/offer-types');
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
    setEditing(null);
    setDraft(EMPTY_DRAFT);
    setFormError(null);
    setFormKey((k) => k + 1);
  }

  function startEdit(type: OfferTypeOption) {
    setFormError(null);
    setConfirmId(null);
    setEditing(type);
    setDraft({
      kind: type.kind,
      nameAr: type.nameAr,
      nameEn: type.nameEn,
      infoAr: type.infoAr,
      infoEn: type.infoEn,
      specialtyIds: type.specialties.map((s) => s.id),
      bookNow: type.bookNow,
      askSpecialty: type.askSpecialty,
    });
    setFormKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function toggleSpecialty(id: string) {
    setDraft({
      ...draft,
      specialtyIds: draft.specialtyIds.includes(id)
        ? draft.specialtyIds.filter((x) => x !== id)
        : [...draft.specialtyIds, id],
    });
  }

  function explain(err: unknown): string {
    if (err instanceof ApiError) {
      if (err.serverMessage) return err.serverMessage;
      if (err.status === 400) return t('errors.invalid');
      if (err.status === 404) return t('errors.notFound');
      if (err.status === 403) return t('errors.forbidden');
    }
    return t('errors.network');
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const body = {
      kind: draft.kind,
      nameAr: draft.nameAr.trim(),
      nameEn: draft.nameEn.trim(),
      infoAr: draft.infoAr.trim(),
      infoEn: draft.infoEn.trim(),
      specialtyIds: draft.kind === 'appointment' && !draft.askSpecialty ? draft.specialtyIds : [],
      bookNow: draft.bookNow,
      askSpecialty: draft.kind === 'appointment' && draft.askSpecialty,
    };
    setBusy('save');
    try {
      if (editing) {
        await apiFetch(`/marketer/offer-types/${editing.id}`, { method: 'PUT', body });
      } else {
        await apiFetch('/marketer/offer-types', { method: 'POST', body });
      }
      resetForm();
      await load();
    } catch (err) {
      setFormError(explain(err));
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
      if (editing?.id === id) resetForm();
      await load();
    } catch (err) {
      setLoadError(explain(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="flex flex-col gap-8">
      <div>
        <SectionTitle as="h1" icon={Tags}>{t('title')}</SectionTitle>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      <form key={formKey} onSubmit={onSubmit} className="grid gap-4 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5 sm:grid-cols-2">
        <h2 className="text-lg font-semibold text-navy sm:col-span-2">{editing ? t('editTitle') : t('newTitle')}</h2>

        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          {t('fields.kind')}
          <select
            value={draft.kind}
            disabled={editing !== null}
            onChange={(e) => setDraft({ ...draft, kind: e.target.value as OfferTypeKind })}
            className={FIELD}
          >
            <option value="appointment">{t('kinds.appointment')}</option>
            <option value="medicine">{t('kinds.medicine')}</option>
          </select>
          {editing && <span className="text-xs text-muted-foreground">{t('kindLocked')}</span>}
        </label>

        <label className="flex flex-col gap-1 text-sm">
          {t('fields.nameEn')}
          <input required dir="ltr" maxLength={80} value={draft.nameEn} onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })} className={FIELD} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.nameAr')}
          <input required maxLength={80} value={draft.nameAr} onChange={(e) => setDraft({ ...draft, nameAr: e.target.value })} className={FIELD} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.infoEn')}
          <textarea dir="ltr" rows={3} maxLength={500} value={draft.infoEn} onChange={(e) => setDraft({ ...draft, infoEn: e.target.value })} className={AREA} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.infoAr')}
          <textarea rows={3} maxLength={500} value={draft.infoAr} onChange={(e) => setDraft({ ...draft, infoAr: e.target.value })} className={AREA} />
        </label>
        <p className="text-xs text-muted-foreground sm:col-span-2">{t('infoHint')}</p>

        {draft.kind === 'appointment' && (
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={draft.askSpecialty} onChange={(e) => setDraft({ ...draft, askSpecialty: e.target.checked })} />
            {t('fields.askSpecialty')}
          </label>
        )}
        {draft.kind === 'appointment' && draft.askSpecialty && <p className="text-xs text-muted-foreground sm:col-span-2">{t('askSpecialtyHint')}</p>}

        {draft.kind === 'appointment' && !draft.askSpecialty && (
          <fieldset className="flex flex-col gap-2 rounded-xl border p-3 text-sm sm:col-span-2">
            <legend className="px-1">{t('fields.specialties')}</legend>
            {specialties.length === 0 ? (
              <p className="text-muted-foreground">{t('noSpecialties')}</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {specialties.map((specialty) => (
                  <li key={specialty.id}>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={draft.specialtyIds.includes(specialty.id)} onChange={() => toggleSpecialty(specialty.id)} />
                      {locale === 'ar' ? specialty.nameAr : specialty.nameEn}
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <span className="text-xs text-muted-foreground">{t('specialtiesHint')}</span>
          </fieldset>
        )}

        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={draft.bookNow} onChange={(e) => setDraft({ ...draft, bookNow: e.target.checked })} />
          {t('fields.bookNow')}
        </label>
        <p className="text-xs text-muted-foreground sm:col-span-2">
          {draft.kind === 'medicine' ? t('bookNowMedicineHint') : t('bookNowHint')}
        </p>

        {formError && (
          <p role="alert" className="text-sm text-destructive sm:col-span-2">
            {formError}
          </p>
        )}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" disabled={busy === 'save'}>
            {busy === 'save' ? t('saving') : editing ? t('save') : t('create')}
          </Button>
          {editing && (
            <Button type="button" variant="outline" onClick={resetForm}>
              {t('cancel')}
            </Button>
          )}
        </div>
      </form>

      {loadError && <p role="alert" className="text-destructive">{loadError}</p>}
      {items === null && !loadError && <ListRowsSkeleton label={t('loading')} count={3} />}
      {items && items.length === 0 && <p className="text-muted-foreground">{t('empty')}</p>}

      {items && items.length > 0 && (
        <ul className="flex flex-col gap-3">
          {items.map((type) => (
            <li key={type.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border bg-card p-4 shadow-sm shadow-navy/5">
              <div className="flex flex-col gap-1">
                <p className="font-semibold text-navy">{offerTypeLabel(type, locale)}</p>
                <p className="text-sm text-muted-foreground">
                  {t(`kinds.${type.kind}`)}
                  {type.kind === 'appointment' && ` · ${type.bookNow ? t('bookNowOn') : t('bookNowOff')}`}
                </p>
                {type.kind === 'appointment' && type.askSpecialty && (
                  <p className="text-sm">{t('askSpecialtyList')}</p>
                )}
                {type.kind === 'appointment' && !type.askSpecialty && type.specialties.length > 0 && (
                  <p className="text-sm">
                    {t('specialtiesList')}: {type.specialties.map((s) => (locale === 'ar' ? s.nameAr : s.nameEn)).join(', ')}
                  </p>
                )}
                {offerTypeInfo(type, locale) && <p className="text-sm text-muted-foreground">{offerTypeInfo(type, locale)}</p>}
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
      )}
    </section>
  );
}
