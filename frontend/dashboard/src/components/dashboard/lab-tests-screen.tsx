'use client';

import { TableSkeleton } from './loading-shapes';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { apiFetch, ApiError } from '@/lib/api';

type Kind = 'single' | 'panel' | 'calculated';
type Formula = 'sum' | 'difference' | 'ratio' | 'average' | 'anion_gap' | 'ldl';

// How many source tests each fixed formula takes, in order (card 12.10). Matches the server.
const FORMULA_INPUTS: Record<Formula, number> = {
  sum: 2,
  difference: 2,
  ratio: 2,
  average: 2,
  anion_gap: 3,
  ldl: 3,
};
const FORMULA_KEYS = Object.keys(FORMULA_INPUTS) as Formula[];

type ManagedTest = {
  id: string;
  nameAr: string;
  nameEn: string;
  price: number;
  unit: string | null;
  normalRangeMale: string | null;
  normalRangeFemale: string | null;
  kind: Kind;
  formula: Formula | null;
  panelTestIds: string[];
  sourceTestIds: string[];
  main: boolean;
  active: boolean;
};

type Form = {
  nameAr: string;
  nameEn: string;
  price: string;
  unit: string;
  normalRangeMale: string;
  normalRangeFemale: string;
  kind: Kind;
  formula: Formula | '';
  panelTestIds: string[];
  sourceTestIds: string[];
};

const EMPTY: Form = {
  nameAr: '',
  nameEn: '',
  price: '',
  unit: '',
  normalRangeMale: '',
  normalRangeFemale: '',
  kind: 'single',
  formula: '',
  panelTestIds: [],
  sourceTestIds: [],
};

// The lab's test management page (card 12.8), with panels and calculated tests (card 12.10). Lab staff add, change,
// remove and restore tests. A removed test is not offered for new bookings, but past bookings and reports keep it.
export function LabTestsScreen() {
  const t = useTranslations('labTests');
  const locale = useLocale();
  const [items, setItems] = useState<ManagedTest[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<{ items: ManagedTest[] }>('/lab/tests/manage')
      .then((res) => {
        setItems(res.items);
        setLoadError(null);
      })
      .catch(() => setLoadError(t('errors.load')));
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const name = (x: { nameAr: string; nameEn: string }) => (locale === 'ar' ? x.nameAr : x.nameEn);
  // Only single tests can go under a panel or feed a formula (card 12.10).
  const singles = (items ?? []).filter((x) => x.active && x.kind === 'single' && x.id !== editingId);

  function startEdit(test: ManagedTest) {
    setEditingId(test.id);
    setFormError(null);
    setForm({
      nameAr: test.nameAr,
      nameEn: test.nameEn,
      price: String(test.price),
      unit: test.unit ?? '',
      normalRangeMale: test.normalRangeMale ?? '',
      normalRangeFemale: test.normalRangeFemale ?? '',
      kind: test.kind,
      formula: test.formula ?? '',
      panelTestIds: test.panelTestIds,
      sourceTestIds: test.sourceTestIds,
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY);
    setFormError(null);
  }

  function errorFor(err: unknown): string {
    if (err instanceof ApiError) {
      if (err.status === 409) return err.serverMessage || t('errors.nameTaken');
      if (err.status === 400) return err.serverMessage || t('errors.check');
    }
    return t('errors.network');
  }

  function togglePanelTest(id: string) {
    setForm((prev) => ({
      ...prev,
      panelTestIds: prev.panelTestIds.includes(id)
        ? prev.panelTestIds.filter((x) => x !== id)
        : [...prev.panelTestIds, id],
    }));
  }

  function setSource(position: number, id: string) {
    setForm((prev) => {
      const next = [...prev.sourceTestIds];
      next[position] = id;
      return { ...prev, sourceTestIds: next.filter(Boolean) };
    });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);
    const body = {
      nameAr: form.nameAr,
      nameEn: form.nameEn,
      price: Number(form.price),
      unit: form.unit.trim() || null,
      normalRangeMale: form.normalRangeMale.trim() || null,
      normalRangeFemale: form.normalRangeFemale.trim() || null,
      kind: form.kind,
      formula: form.kind === 'calculated' ? form.formula || null : null,
      panelTestIds: form.kind === 'panel' ? form.panelTestIds : [],
      sourceTestIds: form.kind === 'calculated' ? form.sourceTestIds : [],
    };
    try {
      if (editingId) {
        await apiFetch(`/lab/tests/${editingId}`, { method: 'PUT', body });
      } else {
        await apiFetch('/lab/tests', { method: 'POST', body });
      }
      cancelEdit();
      load();
    } catch (err) {
      setFormError(errorFor(err));
    } finally {
      setSaving(false);
    }
  }

  async function toggle(test: ManagedTest) {
    setRowBusy(test.id);
    setRowError(null);
    try {
      await apiFetch(`/lab/tests/${test.id}${test.active ? '' : '/restore'}`, {
        method: test.active ? 'DELETE' : 'POST',
      });
      load();
    } catch (err) {
      setRowError(
        err instanceof ApiError && (err.status === 409 || err.status === 400)
          ? err.serverMessage || t('errors.nameTaken')
          : t('errors.network'),
      );
    } finally {
      setRowBusy(null);
    }
  }

  // Adds a test to the main list or takes it off (card B, D-302). Staff and marketers see that list.
  async function toggleMain(test: ManagedTest) {
    setRowBusy(test.id);
    setRowError(null);
    try {
      await apiFetch(`/lab/tests/${test.id}/main`, { method: 'PUT', body: { main: !test.main } });
      load();
    } catch (err) {
      setRowError(
        err instanceof ApiError && err.status === 409 && err.serverMessage
          ? err.serverMessage
          : t('errors.network'),
      );
    } finally {
      setRowBusy(null);
    }
  }

  const kindLabel = (test: ManagedTest) => {
    if (test.kind === 'panel') return t('kindPanelWith', { count: test.panelTestIds.length });
    if (test.kind === 'calculated') return t('kindCalculatedWith', { formula: t(`formulas.${test.formula}`) });
    return t('kindSingle');
  };

  const field = (
    key: 'nameAr' | 'nameEn' | 'unit' | 'normalRangeMale' | 'normalRangeFemale',
    label: string,
    props: { required?: boolean; maxLength?: number } = {},
  ) => (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <input
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        className="rounded-md border bg-background px-3 py-2 text-sm"
        {...props}
      />
    </label>
  );

  const formulaInputs = form.formula ? FORMULA_INPUTS[form.formula] : 0;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/lab" className="text-sm text-muted-foreground hover:underline">
          {t('back')}
        </Link>
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('subtitle')}</p>
      </div>

      <form onSubmit={save} className="grid gap-3 rounded-md border bg-card p-4 sm:grid-cols-2">
        <h2 className="text-sm font-medium sm:col-span-2">{editingId ? t('editTitle') : t('addTitle')}</h2>
        {field('nameEn', t('nameEn'), { required: true, maxLength: 100 })}
        {field('nameAr', t('nameAr'), { required: true, maxLength: 100 })}
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">{t('price')}</span>
          <input
            type="number"
            min={0}
            step="0.01"
            required
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            className="rounded-md border bg-background px-3 py-2 text-sm"
          />
        </label>
        {field('unit', t('unit'), { maxLength: 30 })}
        {field('normalRangeMale', t('normalRangeMale'), { maxLength: 100 })}
        {field('normalRangeFemale', t('normalRangeFemale'), { maxLength: 100 })}

        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="text-muted-foreground">{t('kind')}</span>
          <select
            value={form.kind}
            onChange={(e) => setForm({ ...form, kind: e.target.value as Kind })}
            className="rounded-md border bg-background px-3 py-2 text-sm"
          >
            <option value="single">{t('kindSingle')}</option>
            <option value="panel">{t('kindPanel')}</option>
            <option value="calculated">{t('kindCalculated')}</option>
          </select>
        </label>

        {form.kind === 'panel' && (
          <fieldset className="flex flex-col gap-2 text-sm sm:col-span-2">
            <legend className="text-muted-foreground">{t('panelTests')}</legend>
            {singles.length === 0 && <p className="text-muted-foreground">{t('noSingles')}</p>}
            {singles.map((test) => (
              <label key={test.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.panelTestIds.includes(test.id)}
                  onChange={() => togglePanelTest(test.id)}
                />
                {name(test)}
              </label>
            ))}
          </fieldset>
        )}

        {form.kind === 'calculated' && (
          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              <span className="text-muted-foreground">{t('formula')}</span>
              <select
                value={form.formula}
                onChange={(e) =>
                  setForm({ ...form, formula: e.target.value as Formula | '', sourceTestIds: [] })
                }
                className="rounded-md border bg-background px-3 py-2 text-sm"
                required
              >
                <option value="">{t('formulaPick')}</option>
                {FORMULA_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {t(`formulas.${key}`)}
                  </option>
                ))}
              </select>
            </label>
            {Array.from({ length: formulaInputs }, (_, position) => (
              <label key={position} className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">
                  {t('sourceSlot', { number: position + 1 })}
                </span>
                <select
                  value={form.sourceTestIds[position] ?? ''}
                  onChange={(e) => setSource(position, e.target.value)}
                  required
                  className="rounded-md border bg-background px-3 py-2 text-sm"
                >
                  <option value="">{t('sourcePick')}</option>
                  {singles
                    .filter(
                      (test) =>
                        test.id === form.sourceTestIds[position] ||
                        !form.sourceTestIds.includes(test.id),
                    )
                    .map((test) => (
                      <option key={test.id} value={test.id}>
                        {name(test)}
                      </option>
                    ))}
                </select>
              </label>
            ))}
          </div>
        )}

        {formError && (
          <p role="alert" className="text-sm text-destructive sm:col-span-2">
            {formError}
          </p>
        )}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="submit" disabled={saving}>
            {saving ? t('saving') : editingId ? t('save') : t('add')}
          </Button>
          {editingId && (
            <Button type="button" variant="outline" onClick={cancelEdit} disabled={saving}>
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
      {rowError && (
        <p role="alert" className="text-sm text-destructive">
          {rowError}
        </p>
      )}
      {!items && !loadError && <TableSkeleton label={t('loading')} columns={4} rows={5} minWidth="min-w-0" />}
      {items && items.length === 0 && <p className="text-sm">{t('empty')}</p>}

      {items && items.length > 0 && (
        <div className="overflow-x-auto rounded-md border bg-card">
          <table className="w-full text-sm">
            <thead className="text-start text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-start font-medium">{t('test')}</th>
                <th className="px-3 py-2 text-start font-medium">{t('kind')}</th>
                <th className="px-3 py-2 text-start font-medium">{t('unit')}</th>
                <th className="px-3 py-2 text-start font-medium">{t('price')}</th>
                <th className="px-3 py-2 text-start font-medium">{t('normalRangeMale')}</th>
                <th className="px-3 py-2 text-start font-medium">{t('normalRangeFemale')}</th>
                <th className="px-3 py-2 text-start font-medium">{t('mainColumn')}</th>
                <th className="px-3 py-2 text-start font-medium">{t('status')}</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {items.map((test) => (
                <tr key={test.id} className="border-t align-top">
                  <td className="px-3 py-2 font-medium">{name(test)}</td>
                  <td className="px-3 py-2">{kindLabel(test)}</td>
                  <td className="px-3 py-2">{test.unit ?? '—'}</td>
                  <td className="px-3 py-2 tabular-nums">{test.price.toFixed(2)}</td>
                  <td className="px-3 py-2">{test.normalRangeMale ?? '—'}</td>
                  <td className="px-3 py-2">{test.normalRangeFemale ?? '—'}</td>
                  <td className="px-3 py-2">{test.main ? t('mainYes') : t('mainNo')}</td>
                  <td className="px-3 py-2">
                    <span className={test.active ? '' : 'text-muted-foreground'}>
                      {test.active ? t('active') : t('removed')}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => startEdit(test)}>
                        {t('edit')}
                      </Button>
                      {test.active && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => toggleMain(test)}
                          disabled={rowBusy === test.id}
                        >
                          {test.main ? t('mainRemove') : t('mainAdd')}
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggle(test)}
                        disabled={rowBusy === test.id}
                      >
                        {test.active ? t('remove') : t('restore')}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
