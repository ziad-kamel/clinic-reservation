'use client';

import { SectionTitle } from '@/components/dashboard/section-title';
import { useSession } from '@/components/dashboard/dashboard-shell';
import { Percent } from 'lucide-react';
import { ListRowsSkeleton } from './loading-shapes';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, apiUpload, ApiError } from '@/lib/api';

type OfferStatus = 'upcoming' | 'active' | 'ended' | 'removed';

/**
 * What the offer is for (D-231, card 3). appointment: a doctor visit with a discount, booked with Book now when its type
 * says so. general: a type with no specialization (medicine now, radiology later), with a price. lab_test: a lab offer
 * with a discount. medicine: an offer made before offer types, kept as it was.
 */
type OfferTargetType = 'appointment' | 'general' | 'lab_test' | 'medicine';

type LabTestOption = { id: string; nameAr: string; nameEn: string; price: number };

/** An offer type from the Offer types page, as the offers form lists it. */
type OfferTypeOption = {
  id: string;
  nameAr: string;
  nameEn: string;
  specialtyNameAr: string | null;
  specialtyNameEn: string | null;
  targetType: 'appointment' | 'general';
  discountMode: 'percent' | 'amount';
};

type Offer = {
  id: string;
  targetType: OfferTargetType;
  /** The offer type the offer was made from. Empty for lab offers and for offers made before offer types. */
  offerTypeId: string | null;
  offerTypeNameAr: string | null;
  offerTypeNameEn: string | null;
  /** Lab offers: false when the offer covers only the tests in labTestIds (card 12.13). */
  allLabTests?: boolean;
  labTestIds?: string[];
  /** Lab offers: a percent off each test, or a typed price per test as one bundle (D-347). */
  labPricing?: 'percent' | 'price';
  /** True: guests see the offer but cannot book it (26 Dec). */
  loggedInOnly?: boolean;
  labTestPrices?: { labTestId: string; price: number | null }[];
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  imageUrl: string | null;
  /** Doctor visit and lab offers. General offers have a price instead. */
  discountPercent: number | null;
  discountAmount: number | null;
  price: number | null;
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

/** One choice of "What the offer is for": a type ("type:<id>"), lab tests, or a kind of offer made before types. */
type KindOption = { value: string; label: string; kind: OfferTargetType };

type Draft = {
  pick: string;
  allLabTests: boolean;
  labTestIds: string[];
  labPricing: 'percent' | 'price';
  labPrices: Record<string, string>;
  loggedInOnly: boolean;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  discountPercent: string;
  discountAmount: string;
  price: string;
  startsAt: string;
  endsAt: string;
};

const INPUT = 'h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none';

const EMPTY_DRAFT: Draft = {
  pick: '',
  // A new offer covers only the tests it names, so a lab offer never reaches every test by accident (D-308).
  allLabTests: false,
  labTestIds: [],
  labPricing: 'percent',
  labPrices: {},
  // Off by default: every offer stays open to guests unless the marketer turns this on (26 Dec).
  loggedInOnly: false,
  titleAr: '',
  titleEn: '',
  descriptionAr: '',
  descriptionEn: '',
  discountPercent: '',
  discountAmount: '',
  price: '',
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
  // Relaunching an ended offer (D-370): the form opens with the data filled and the dates left blank.
  const [relaunching, setRelaunching] = useState(false);
  // A running offer (D-368): only the name, text, image and end date can change, so the rest is locked.
  const running = editing?.status === 'active';
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [image, setImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [labTests, setLabTests] = useState<LabTestOption[]>([]);
  const [offerTypes, setOfferTypes] = useState<OfferTypeOption[]>([]);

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

  // The offer types the form picks from (card 3). The Offer types page adds and edits them.
  useEffect(() => {
    apiFetch<{ items: OfferTypeOption[] }>('/marketer/offer-types')
      .then((res) => setOfferTypes(res.items))
      .catch(() => setOfferTypes([]));
  }, []);

  // What the offer is for: the active offer types, then lab tests. An offer made before types, or from a type that
  // was removed, keeps its own choice so the marketer can still save it.
  const kindOptions = useMemo<KindOption[]>(() => {
    const options: KindOption[] = offerTypes.map((type) => {
      const name = locale === 'ar' ? type.nameAr : type.nameEn;
      const place =
        type.targetType === 'general'
          ? t('types.general')
          : (locale === 'ar' ? type.specialtyNameAr : type.specialtyNameEn) ?? t('types.appointment');
      return { value: `type:${type.id}`, label: `${name} · ${place}`, kind: type.targetType };
    });
    if (editing?.offerTypeId && !offerTypes.some((type) => type.id === editing.offerTypeId)) {
      const name = (locale === 'ar' ? editing.offerTypeNameAr : editing.offerTypeNameEn) ?? '';
      options.push({
        value: `type:${editing.offerTypeId}`,
        label: `${name} ${t('removedType')}`,
        kind: editing.targetType,
      });
    }
    options.push({ value: 'lab_test', label: t('types.lab_test'), kind: 'lab_test' });
    if (editing && !editing.offerTypeId && editing.targetType !== 'lab_test') {
      options.push({
        value: `legacy:${editing.targetType}`,
        label: `${t(`types.${editing.targetType}`)} ${t('legacy')}`,
        kind: editing.targetType,
      });
    }
    return options;
  }, [offerTypes, editing, locale, t]);
  const pickedKind = kindOptions.find((option) => option.value === draft.pick)?.kind ?? null;
  const isGeneral = pickedKind === 'general';
  // A doctor visit type of the amount mode takes a fixed amount off, not a percent (card 3 follow-up).
  const pickedType = offerTypes.find((type) => `type:${type.id}` === draft.pick);
  const isAmount = !isGeneral && (pickedType ? pickedType.discountMode === 'amount' : editing?.discountAmount != null);
  const isLab = pickedKind === 'lab_test';
  // A price-per-test lab offer: each picked test has its own typed price, and the patient books them together (D-347, D-348).
  const isLabPrice = isLab && draft.labPricing === 'price';
  const labPriceTotal = draft.labTestIds.reduce((sum, id) => sum + (Number(draft.labPrices[id]) || 0), 0);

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

  // Deleted (removed) offers are shown only to the super admin (D-371); the marketer does not see them.
  const session = useSession();
  const canSeeRemoved = session.role === 'super_admin' || session.role === 'chef_admin';
  const grouped = useMemo(
    () =>
      STATUSES.filter((status) => canSeeRemoved || status !== 'removed').map((status) => ({
        status,
        offers: (items ?? []).filter((o) => o.status === status),
      })),
    [items, canSeeRemoved],
  );

  function resetForm() {
    setEditing(null);
    setRelaunching(false);
    setDraft(EMPTY_DRAFT);
    setImage(null);
    setFormError(null);
    setFormKey((k) => k + 1);
  }

  function startEdit(offer: Offer, relaunch = false) {
    setFormError(null);
    setConfirmId(null);
    setEditing(offer);
    setRelaunching(relaunch);
    setImage(null);
    setFormKey((k) => k + 1);
    setDraft({
      pick: offer.offerTypeId
        ? `type:${offer.offerTypeId}`
        : offer.targetType === 'lab_test'
          ? 'lab_test'
          : `legacy:${offer.targetType}`,
      allLabTests: offer.allLabTests ?? true,
      labTestIds: offer.labTestIds ?? [],
      labPricing: offer.labPricing ?? 'percent',
      loggedInOnly: offer.loggedInOnly ?? false,
      labPrices: Object.fromEntries(
        (offer.labTestPrices ?? [])
          .filter((item) => item.price !== null)
          .map((item) => [item.labTestId, String(item.price)]),
      ),
      titleAr: offer.titleAr,
      titleEn: offer.titleEn,
      descriptionAr: offer.descriptionAr,
      descriptionEn: offer.descriptionEn,
      discountPercent: offer.discountPercent === null ? '' : String(offer.discountPercent),
      discountAmount: offer.discountAmount === null ? '' : String(offer.discountAmount),
      price: offer.price === null ? '' : String(offer.price),
      startsAt: relaunch ? '' : toLocalInput(offer.startsAt),
      endsAt: relaunch ? '' : toLocalInput(offer.endsAt),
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
    if (!draft.pick || !pickedKind) {
      setFormError(t('errors.offerType'));
      return;
    }
    if (!editing && !image) {
      setFormError(t('errors.imageRequired'));
      return;
    }
    if (isLabPrice && draft.labTestIds.length === 0) {
      setFormError(t('labPricing.needTests'));
      return;
    }
    const body = new FormData();
    // A type sends its id, and the server takes the kind from the type. Lab and older offers send their kind.
    body.append('offerTypeId', draft.pick.startsWith('type:') ? draft.pick.slice('type:'.length) : '');
    body.append('targetType', pickedKind);
    body.append('allLabTests', isLabPrice ? 'false' : draft.allLabTests ? 'true' : 'false');
    body.append('labTestIds', JSON.stringify(draft.labTestIds));
    body.append('labPricing', isLabPrice ? 'price' : 'percent');
    body.append('loggedInOnly', draft.loggedInOnly ? 'true' : 'false');
    body.append(
      'labTestPrices',
      isLabPrice
        ? JSON.stringify(draft.labTestIds.map((id) => ({ labTestId: id, price: Number(draft.labPrices[id]) })))
        : '',
    );
    body.append('titleAr', draft.titleAr.trim());
    body.append('titleEn', draft.titleEn.trim());
    body.append('descriptionAr', draft.descriptionAr.trim());
    body.append('descriptionEn', draft.descriptionEn.trim());
    body.append('discountPercent', isGeneral || isAmount || isLabPrice ? '' : draft.discountPercent.trim());
    body.append('discountAmount', isAmount ? draft.discountAmount.trim() : '');
    body.append('price', isGeneral ? draft.price.trim() : '');
    body.append('startsAt', new Date(draft.startsAt).toISOString());
    body.append('endsAt', new Date(draft.endsAt).toISOString());
    if (image) body.append('image', image);

    setFormError(null);
    setBusy('save');
    try {
      if (editing) {
        await apiUpload(relaunching ? `/marketer/offers/${editing.id}/relaunch` : `/marketer/offers/${editing.id}`, body, 'PUT');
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
        <h2 className="text-lg font-semibold text-navy sm:col-span-2">{editing ? (relaunching ? t('relaunchTitle') : t('editTitle')) : t('newTitle')}</h2>
        {editing && <p className="text-sm text-muted-foreground sm:col-span-2">{relaunching ? t('relaunchHint') : running ? t('editHintRunning') : t('editHint')}</p>}

        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          {t('fields.offerType')}
          <select required disabled={running} value={draft.pick} onChange={(e) => setDraft({ ...draft, pick: e.target.value })} className={INPUT}>
            <option value="" disabled>
              {t('choose')}
            </option>
            {kindOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <span className="text-xs text-muted-foreground">{t('offerTypeHint')}</span>
        </label>
        {isLab && (
          <fieldset disabled={running} className="flex flex-col gap-2 rounded-xl border p-3 text-sm sm:col-span-2">
            <legend className="px-1">{t('labPricing.title')}</legend>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="labPricing"
                checked={draft.labPricing === 'percent'}
                onChange={() => setDraft({ ...draft, labPricing: 'percent', allLabTests: false, labTestIds: [], labPrices: {} })}
              />
              {t('labPricing.percent')}
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="labPricing"
                checked={draft.labPricing === 'price'}
                onChange={() => setDraft({ ...draft, labPricing: 'price', allLabTests: false, labTestIds: [], labPrices: {} })}
              />
              {t('labPricing.price')}
            </label>
            {isLabPrice ? (
              <>
                <p className="text-muted-foreground">{t('labPricing.priceHint')}</p>
                {labTests.length === 0 ? (
                  <p className="text-muted-foreground">{t('labScope.none')}</p>
                ) : (
                  <ul className="grid gap-2">
                    {labTests.map((test) => {
                      const picked = draft.labTestIds.includes(test.id);
                      const name = locale === 'ar' ? test.nameAr : test.nameEn;
                      return (
                        <li key={test.id} className="flex flex-wrap items-center gap-3">
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={picked}
                              onChange={() =>
                                setDraft({
                                  ...draft,
                                  labTestIds: picked
                                    ? draft.labTestIds.filter((id) => id !== test.id)
                                    : [...draft.labTestIds, test.id],
                                })
                              }
                            />
                            {name}
                            <span className="text-muted-foreground">· {test.price.toFixed(2)}</span>
                          </label>
                          {picked && (
                            <input
                              required
                              type="number"
                              inputMode="decimal"
                              min={0.01}
                              step="0.01"
                              dir="ltr"
                              aria-label={name}
                              value={draft.labPrices[test.id] ?? ''}
                              onChange={(e) =>
                                setDraft({ ...draft, labPrices: { ...draft.labPrices, [test.id]: e.target.value } })
                              }
                              className={`${INPUT} w-32`}
                            />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
                <p className="font-medium" dir="ltr">
                  {t('labPricing.total')}: {labPriceTotal.toFixed(2)}
                </p>
              </>
            ) : (
              <>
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
              </>
            )}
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
        {isLabPrice ? null : isGeneral ? (
          <label className="flex flex-col gap-1 text-sm">
            {t('fields.price')}
            <input required disabled={running} type="number" inputMode="decimal" min={0.01} step="0.01" dir="ltr" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} className={INPUT} />
          </label>
        ) : isAmount ? (
          <label className="flex flex-col gap-1 text-sm">
            {t('fields.amountOff')}
            <input required disabled={running} type="number" inputMode="decimal" min={0.01} step="0.01" dir="ltr" value={draft.discountAmount} onChange={(e) => setDraft({ ...draft, discountAmount: e.target.value })} className={INPUT} />
          </label>
        ) : (
          <label className="flex flex-col gap-1 text-sm">
            {t('fields.discount')}
            <input required disabled={running} type="number" inputMode="decimal" min={1} max={90} step="0.01" dir="ltr" value={draft.discountPercent} onChange={(e) => setDraft({ ...draft, discountPercent: e.target.value })} className={INPUT} />
          </label>
        )}
        <div className="grid gap-4 sm:grid-cols-2 sm:col-span-1">
          <label className="flex flex-col gap-1 text-sm">
            {t('fields.startsAt')}
            <input required disabled={running} type="datetime-local" dir="ltr" value={draft.startsAt} onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t('fields.endsAt')}
            <input required type="datetime-local" dir="ltr" value={draft.endsAt} onChange={(e) => setDraft({ ...draft, endsAt: e.target.value })} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
          </label>
        </div>

        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            checked={draft.loggedInOnly}
            disabled={running}
            onChange={(e) => setDraft({ ...draft, loggedInOnly: e.target.checked })}
          />
          {t('loggedInOnly')}
        </label>
        <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">{t('loggedInOnlyHint')}</p>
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
                        {offer.titleEn} ·{' '}
                        {offer.labPricing === 'price'
                          ? t('labPricing.listShown', { count: offer.labTestPrices?.length ?? 0 })
                          : offer.discountPercent !== null
                          ? `${offer.discountPercent}%`
                          : offer.discountAmount !== null
                            ? t('amountShown', { amount: offer.discountAmount })
                            : t('priceShown', { price: offer.price ?? '' })} ·{' '}
                        {offer.offerTypeNameEn ?? t(`types.${offer.targetType}`)}
                      </p>
                      <p dir="rtl">{offer.titleAr}</p>
                      <p className="text-sm text-muted-foreground">
                        {t('window', { from: formatWhen(offer.startsAt, locale), to: formatWhen(offer.endsAt, locale) })}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {offer.status === 'ended' && (
                        <Button size="sm" variant="outline" onClick={() => startEdit(offer, true)}>
                          {t('relaunch')}
                        </Button>
                      )}
                      {(offer.status === 'upcoming' || offer.status === 'active') && (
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
