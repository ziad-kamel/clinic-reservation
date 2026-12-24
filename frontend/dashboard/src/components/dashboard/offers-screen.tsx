'use client';

import { SectionTitle } from '@/components/dashboard/section-title';
import { Percent } from 'lucide-react';
import { ListRowsSkeleton } from './loading-shapes';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, apiUpload, ApiError } from '@/lib/api';
import { offerTypeInfo, offerTypeLabel, type OfferTypeOption } from './offer-types-screen';

type Specialty = { id: string; nameAr: string; nameEn: string };

type OfferStatus = 'upcoming' | 'active' | 'ended' | 'removed';

/** What the offer is for (D-231). Only doctor appointment offers are booked; the others show details only (D-232). */
type OfferTargetType = 'appointment' | 'lab_test' | 'medicine';

type LabTestOption = { id: string; nameAr: string; nameEn: string };

type Offer = {
  id: string;
  targetType: OfferTargetType;
  /** The offer type (card 3). Null for lab offers and for offers made before offer types. */
  offerTypeId: string | null;
  /** Specialties this offer covers, when its type asks for them on each offer (card 3). */
  specialtyIds?: string[];
  /** Lab offers: false when the offer covers only the tests in labTestIds (card 12.13). */
  allLabTests?: boolean;
  labTestIds?: string[];
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  imageUrl: string | null;
  discountPercent: number;
  startsAt: string;
  endsAt: string;
  removedAt: string | null;
  status: OfferStatus;
};

const STATUSES: OfferStatus[] = ['active', 'upcoming', 'ended', 'removed'];
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** An ISO instant as the value of a datetime-local field (the marketer's own clock). */
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatWhen(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', hour12: true }).format(new Date(iso));
}

type Draft = {
  /** Empty until the marketer picks an offer type or lab tests. */
  targetType: OfferTargetType | '';
  offerTypeId: string;
  specialtyIds: string[];
  allLabTests: boolean;
  labTestIds: string[];
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  discountPercent: string;
  startsAt: string;
  endsAt: string;
};

// New offers default to a doctor appointment, the type every offer had before (D-231).
const EMPTY_DRAFT: Draft = {
  targetType: '',
  offerTypeId: '',
  specialtyIds: [],
  // A new offer covers only the tests it names, so a lab offer never reaches every test by accident (D-308).
  allLabTests: false,
  labTestIds: [],
  titleAr: '',
  titleEn: '',
  descriptionAr: '',
  descriptionEn: '',
  discountPercent: '',
  startsAt: '',
  endsAt: '',
};

export function OffersScreen() {
  const t = useTranslations('offers');
  const locale = useLocale();
  const [items, setItems] = useState<Offer[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<Offer | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [image, setImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [labTests, setLabTests] = useState<LabTestOption[]>([]);
  const [offerTypes, setOfferTypes] = useState<OfferTypeOption[]>([]);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);

  const load = useCallback(async () => {
    try {
      setItems(await apiFetch<Offer[]>('/marketer/offers'));
      setLoadError(null);
    } catch {
      setLoadError(t('errors.load'));
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  // The lab tests a lab offer can cover (card 12.13).
  useEffect(() => {
    apiFetch<{ items: LabTestOption[] }>('/marketer/offers/lab-tests')
      .then((res) => setLabTests(res.items))
      .catch(() => setLabTests([]));
  }, []);

  // The active offer types the form can pick from (card 3).
  useEffect(() => {
    apiFetch<{ items: OfferTypeOption[]; specialties: Specialty[] }>('/marketer/offer-types')
      .then((res) => {
        setOfferTypes(res.items);
        setSpecialties(res.specialties);
      })
      .catch(() => {
        setOfferTypes([]);
        setSpecialties([]);
      });
  }, []);

  // The preview is a local object URL; it is released when the image changes or the screen closes.
  useEffect(() => {
    if (!image) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(image);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const grouped = useMemo(
    () => STATUSES.map((status) => ({ status, offers: (items ?? []).filter((o) => o.status === status) })),
    [items],
  );

  function resetForm() {
    setEditing(null);
    setDraft(EMPTY_DRAFT);
    setImage(null);
    setFormError(null);
    setFormKey((k) => k + 1);
  }

  function startEdit(offer: Offer) {
    setFormError(null);
    setConfirmId(null);
    setEditing(offer);
    setImage(null);
    setFormKey((k) => k + 1);
    setDraft({
      targetType: offer.targetType,
      offerTypeId: offer.offerTypeId ?? '',
      specialtyIds: offer.specialtyIds ?? [],
      allLabTests: offer.allLabTests ?? true,
      labTestIds: offer.labTestIds ?? [],
      titleAr: offer.titleAr,
      titleEn: offer.titleEn,
      descriptionAr: offer.descriptionAr,
      descriptionEn: offer.descriptionEn,
      discountPercent: String(offer.discountPercent),
      startsAt: toLocalInput(offer.startsAt),
      endsAt: toLocalInput(offer.endsAt),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // The server's own message is shown when it has one, so the marketer sees the real reason (for example that
  // the image could not be stored). A 404 on save means the request never reached the offers routes, which is
  // not the same as the offer being gone, so it gets its own text.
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

  function pickImage(file: File | undefined) {
    setFormError(null);
    if (!file) {
      setImage(null);
      return;
    }
    if (!IMAGE_TYPES.includes(file.type)) {
      setFormError(t('errors.imageType'));
      setImage(null);
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setFormError(t('errors.imageSize'));
      setImage(null);
      return;
    }
    setImage(file);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing && !image) {
      setFormError(t('errors.imageRequired'));
      return;
    }
    const body = new FormData();
    body.append('targetType', draft.targetType);
    body.append('offerTypeId', draft.offerTypeId);
    body.append('specialtyIds', JSON.stringify(draft.specialtyIds));
    body.append('allLabTests', draft.allLabTests ? 'true' : 'false');
    body.append('labTestIds', JSON.stringify(draft.labTestIds));
    body.append('titleAr', draft.titleAr.trim());
    body.append('titleEn', draft.titleEn.trim());
    body.append('descriptionAr', draft.descriptionAr.trim());
    body.append('descriptionEn', draft.descriptionEn.trim());
    body.append('discountPercent', draft.discountPercent.trim());
    body.append('startsAt', new Date(draft.startsAt).toISOString());
    body.append('endsAt', new Date(draft.endsAt).toISOString());
    if (image) body.append('image', image);

    setFormError(null);
    setBusy('save');
    try {
      if (editing) {
        await apiUpload(`/marketer/offers/${editing.id}`, body, 'PUT');
      } else {
        await apiUpload('/marketer/offers', body);
      }
      resetForm();
      await load();
    } catch (err) {
      setFormError(explain(err, 'save'));
    } finally {
      setBusy(null);
    }
  }

  async function act(id: string, action: 'end' | 'remove') {
    setLoadError(null);
    setBusy(id);
    try {
      if (action === 'end') {
        await apiFetch(`/marketer/offers/${id}/end`, { method: 'POST' });
      } else {
        await apiFetch(`/marketer/offers/${id}`, { method: 'DELETE' });
      }
      setConfirmId(null);
      if (editing?.id === id) resetForm();
      await load();
    } catch (err) {
      setLoadError(explain(err, 'action'));
    } finally {
      setBusy(null);
    }
  }

  const imageShown = previewUrl ?? (editing?.imageUrl ?? null);

  return (
    <section className="flex flex-col gap-8">
      <div>
        <SectionTitle as="h1" icon={Percent}>{t('title')}</SectionTitle>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      <form key={formKey} onSubmit={onSubmit} className="grid gap-4 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5 sm:grid-cols-2">
        <h2 className="text-lg font-semibold text-navy sm:col-span-2">{editing ? t('editTitle') : t('newTitle')}</h2>
        {editing && <p className="text-sm text-muted-foreground sm:col-span-2">{t('editHint')}</p>}

        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          {t('fields.offerType')}
          <select
            required
            value={draft.offerTypeId || draft.targetType}
            onChange={(e) => {
              const value = e.target.value;
              const picked = offerTypes.find((type) => type.id === value);
              if (picked) {
                setDraft({ ...draft, offerTypeId: picked.id, targetType: picked.kind, specialtyIds: [] });
              } else {
                setDraft({ ...draft, offerTypeId: '', targetType: value as OfferTargetType, specialtyIds: [] });
              }
            }}
            className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
          >
            <option value="" disabled>
              {t('offerTypePick')}
            </option>
            {offerTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {offerTypeLabel(type, locale)} · {t(`offerTypeKinds.${type.kind}`)}
              </option>
            ))}
            <option value="lab_test">{t('types.lab_test')}</option>
            {!draft.offerTypeId && (draft.targetType === 'appointment' || draft.targetType === 'medicine') && (
              <option value={draft.targetType}>{t(`legacy.${draft.targetType}`)}</option>
            )}
          </select>
          <span className="text-xs text-muted-foreground">
            {(() => {
              const picked = offerTypes.find((type) => type.id === draft.offerTypeId);
              return picked && offerTypeInfo(picked, locale) ? offerTypeInfo(picked, locale) : t('offerTypeHint');
            })()}
          </span>
        </label>
        {(() => {
          const picked = offerTypes.find((type) => type.id === draft.offerTypeId);
          if (!picked?.askSpecialty) return null;
          return (
            <fieldset className="flex flex-col gap-2 rounded-xl border p-3 text-sm sm:col-span-2">
              <legend className="px-1">{t('specialtiesForOffer')}</legend>
              {specialties.length === 0 ? (
                <p className="text-muted-foreground">{t('noSpecialties')}</p>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {specialties.map((specialty) => (
                    <li key={specialty.id}>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={draft.specialtyIds.includes(specialty.id)}
                          onChange={() =>
                            setDraft({
                              ...draft,
                              specialtyIds: draft.specialtyIds.includes(specialty.id)
                                ? draft.specialtyIds.filter((id) => id !== specialty.id)
                                : [...draft.specialtyIds, specialty.id],
                            })
                          }
                        />
                        {locale === 'ar' ? specialty.nameAr : specialty.nameEn}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              <span className="text-xs text-muted-foreground">{t('specialtiesForOfferHint')}</span>
            </fieldset>
          );
        })()}
        {draft.targetType === 'lab_test' && (
          <fieldset className="flex flex-col gap-2 rounded-xl border p-3 text-sm sm:col-span-2">
            <legend className="px-1">{t('labScope.title')}</legend>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={draft.allLabTests}
                onChange={(e) => setDraft({ ...draft, allLabTests: e.target.checked, labTestIds: [] })}
              />
              {t('labScope.all')}
            </label>
            {!draft.allLabTests &&
              (labTests.length === 0 ? (
                <p className="text-muted-foreground">{t('labScope.none')}</p>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {labTests.map((test) => (
                    <li key={test.id}>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={draft.labTestIds.includes(test.id)}
                          onChange={() =>
                            setDraft({
                              ...draft,
                              labTestIds: draft.labTestIds.includes(test.id)
                                ? draft.labTestIds.filter((id) => id !== test.id)
                                : [...draft.labTestIds, test.id],
                            })
                          }
                        />
                        {locale === 'ar' ? test.nameAr : test.nameEn}
                      </label>
                    </li>
                  ))}
                </ul>
              ))}
          </fieldset>
        )}
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.titleEn')}
          <input required dir="ltr" maxLength={120} value={draft.titleEn} onChange={(e) => setDraft({ ...draft, titleEn: e.target.value })} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.titleAr')}
          <input required maxLength={120} value={draft.titleAr} onChange={(e) => setDraft({ ...draft, titleAr: e.target.value })} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.descriptionEn')}
          <textarea required dir="ltr" rows={3} maxLength={500} value={draft.descriptionEn} onChange={(e) => setDraft({ ...draft, descriptionEn: e.target.value })} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.descriptionAr')}
          <textarea required rows={3} maxLength={500} value={draft.descriptionAr} onChange={(e) => setDraft({ ...draft, descriptionAr: e.target.value })} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.discount')}
          <input required type="number" inputMode="decimal" min={1} max={90} step="0.01" dir="ltr" value={draft.discountPercent} onChange={(e) => setDraft({ ...draft, discountPercent: e.target.value })} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2 sm:col-span-1">
          <label className="flex flex-col gap-1 text-sm">
            {t('fields.startsAt')}
            <input required type="datetime-local" dir="ltr" value={draft.startsAt} onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t('fields.endsAt')}
            <input required type="datetime-local" dir="ltr" value={draft.endsAt} onChange={(e) => setDraft({ ...draft, endsAt: e.target.value })} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
          </label>
        </div>

        <div className="flex flex-col gap-2 text-sm sm:col-span-2">
          <label className="flex flex-col gap-1">
            {editing ? t('fields.imageReplace') : t('fields.image')}
            <input type="file" accept="image/jpeg,image/png,image/webp" required={!editing} onChange={(e) => pickImage(e.target.files?.[0])} className="text-sm" />
          </label>
          <p className="text-xs text-muted-foreground">{t('imageHint')}</p>
          {imageShown && (
            <img src={imageShown} alt={t('imagePreview')} className="max-h-48 w-auto rounded-md border object-contain" />
          )}
        </div>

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

      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      )}
      {items === null && !loadError && <ListRowsSkeleton label={t('loading')} count={4} />}
      {items && items.length === 0 && <p className="text-muted-foreground">{t('empty')}</p>}

      {items &&
        grouped
          .filter((group) => group.offers.length > 0)
          .map((group) => (
            <div key={group.status} className="flex flex-col gap-3">
              <h2 className="text-lg font-semibold text-navy">{t(`status.${group.status}`)}</h2>
              <ul className="grid gap-3">
                {group.offers.map((offer) => (
                  <li key={offer.id} className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-5 shadow-sm shadow-navy/5">
                    {offer.imageUrl && (
                      <img src={offer.imageUrl} alt="" className="h-16 w-16 rounded-md object-cover" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium" dir="ltr">
                        {offer.titleEn} · {offer.discountPercent}% · {t(`types.${offer.targetType}`)}
                      </p>
                      <p dir="rtl">{offer.titleAr}</p>
                      <p className="text-sm text-muted-foreground">
                        {t('window', { from: formatWhen(offer.startsAt, locale), to: formatWhen(offer.endsAt, locale) })}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {offer.status === 'upcoming' && (
                        <Button size="sm" variant="outline" onClick={() => startEdit(offer)}>
                          {t('edit')}
                        </Button>
                      )}
                      {offer.status === 'active' &&
                        (confirmId === `end-${offer.id}` ? (
                          <Button size="sm" disabled={busy === offer.id} onClick={() => act(offer.id, 'end')}>
                            {t('confirmEnd')}
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" onClick={() => setConfirmId(`end-${offer.id}`)}>
                            {t('end')}
                          </Button>
                        ))}
                      {offer.status !== 'removed' &&
                        (confirmId === offer.id ? (
                          <Button size="sm" variant="destructive" disabled={busy === offer.id} onClick={() => act(offer.id, 'remove')}>
                            {t('confirmRemove')}
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" onClick={() => setConfirmId(offer.id)}>
                            {t('remove')}
                          </Button>
                        ))}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
    </section>
  );
}
