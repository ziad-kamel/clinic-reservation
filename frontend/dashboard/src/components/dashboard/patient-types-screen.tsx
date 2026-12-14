'use client';

import { SectionTitle } from '@/components/dashboard/section-title';
import { Tags } from 'lucide-react';
import { TableSkeleton } from './loading-shapes';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';

type PatientType = {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  discountPercent: number;
  requiresOrganizationName: boolean;
};

type Draft = { nameAr: string; nameEn: string; discountPercent: string; requiresOrganizationName: boolean };

export function PatientTypesScreen() {
  const t = useTranslations('patientTypes');
  const [items, setItems] = useState<PatientType[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({ nameAr: '', nameEn: '', discountPercent: '0', requiresOrganizationName: false });

  const load = useCallback(async () => {
    try {
      setItems(await apiFetch<PatientType[]>('/admin/patient-types'));
      setLoadError(null);
    } catch {
      setLoadError(t('errors.load'));
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  function explain(err: unknown, context: 'save' | 'delete'): string {
    if (err instanceof ApiError) {
      if (err.status === 400) return t('errors.discount');
      if (err.status === 409) return context === 'delete' ? t('errors.inUse') : t('errors.duplicate');
      if (err.status === 404) return t('errors.notFound');
      if (err.status === 403) return t('errors.forbidden');
    }
    return t('errors.network');
  }

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setFormError(null);
    setBusy('create');
    try {
      await apiFetch('/admin/patient-types', {
        method: 'POST',
        body: {
          code: String(data.get('code') ?? '').trim(),
          nameAr: String(data.get('nameAr') ?? '').trim(),
          nameEn: String(data.get('nameEn') ?? '').trim(),
          discountPercent: Number(data.get('discountPercent')),
          requiresOrganizationName: data.get('requiresOrganizationName') === 'on',
        },
      });
      form.reset();
      await load();
    } catch (err) {
      setFormError(explain(err, 'save'));
    } finally {
      setBusy(null);
    }
  }

  async function onSave(id: string) {
    setFormError(null);
    setBusy(id);
    try {
      await apiFetch(`/admin/patient-types/${id}`, {
        method: 'PUT',
        body: {
          nameAr: draft.nameAr.trim(),
          nameEn: draft.nameEn.trim(),
          discountPercent: Number(draft.discountPercent),
          requiresOrganizationName: draft.requiresOrganizationName,
        },
      });
      setEditingId(null);
      await load();
    } catch (err) {
      setFormError(explain(err, 'save'));
    } finally {
      setBusy(null);
    }
  }

  async function onDelete(id: string) {
    setLoadError(null);
    setBusy(id);
    try {
      await apiFetch(`/admin/patient-types/${id}`, { method: 'DELETE' });
      setConfirmId(null);
      await load();
    } catch (err) {
      setLoadError(explain(err, 'delete'));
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

      <form onSubmit={onCreate} className="grid gap-4 rounded-2xl border bg-card p-6 shadow-sm shadow-navy/5 sm:grid-cols-2">
        <h2 className="text-lg font-semibold text-navy sm:col-span-2">{t('newTitle')}</h2>
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.code')}
          <input name="code" dir="ltr" required pattern="[a-z][a-z0-9_]{1,39}" title={t('codeHint')} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
          <span className="text-xs text-muted-foreground">{t('codeHint')}</span>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.discount')}
          <input name="discountPercent" type="number" dir="ltr" required min={0} max={100} step="0.01" defaultValue={0} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.nameEn')}
          <input name="nameEn" dir="ltr" required minLength={2} maxLength={120} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t('fields.nameAr')}
          <input name="nameAr" required minLength={2} maxLength={120} className="h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none" />
        </label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input name="requiresOrganizationName" type="checkbox" />
          {t('fields.requiresOrganizationName')}
        </label>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={busy === 'create'}>
            {busy === 'create' ? t('creating') : t('create')}
          </Button>
        </div>
      </form>

      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      )}

      {items === null && !loadError && <TableSkeleton label={t('loading')} columns={4} rows={4} />}
      {items && items.length === 0 && <p className="text-muted-foreground">{t('empty')}</p>}

      {items && items.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border bg-card shadow-sm shadow-navy/5">
          <table className="w-full min-w-[44rem] text-sm">
            <thead className="border-b text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('table.code')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('table.nameEn')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('table.nameAr')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('table.discount')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('table.organization')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('table.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) =>
                editingId === item.id ? (
                  <tr key={item.id} className="border-b last:border-0">
                    <td className="px-4 py-3 font-mono" dir="ltr">{item.code}</td>
                    <td className="px-4 py-3">
                      <input
                        value={draft.nameEn}
                        dir="ltr"
                        aria-label={t('fields.nameEn')}
                        onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })}
                        className="w-full h-10 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        value={draft.nameAr}
                        aria-label={t('fields.nameAr')}
                        onChange={(e) => setDraft({ ...draft, nameAr: e.target.value })}
                        className="w-full h-10 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        dir="ltr"
                        min={0}
                        max={100}
                        step="0.01"
                        value={draft.discountPercent}
                        aria-label={t('fields.discount')}
                        onChange={(e) => setDraft({ ...draft, discountPercent: e.target.value })}
                        className="w-24 h-10 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={draft.requiresOrganizationName}
                          onChange={(e) => setDraft({ ...draft, requiresOrganizationName: e.target.checked })}
                        />
                        {t('fields.requiresOrganizationName')}
                      </label>
                    </td>
                    <td className="flex flex-wrap gap-2 px-4 py-3">
                      <Button size="sm" disabled={busy === item.id} onClick={() => onSave(item.id)}>
                        {t('save')}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                        {t('cancel')}
                      </Button>
                    </td>
                  </tr>
                ) : (
                  <tr key={item.id} className="border-b last:border-0">
                    <td className="px-4 py-3 font-mono" dir="ltr">{item.code}</td>
                    <td className="px-4 py-3" dir="ltr">{item.nameEn}</td>
                    <td className="px-4 py-3">{item.nameAr}</td>
                    <td className="px-4 py-3" dir="ltr">{item.discountPercent}%</td>
                    <td className="px-4 py-3">{item.requiresOrganizationName ? t('organizationRequired') : '—'}</td>
                    <td className="flex flex-wrap gap-2 px-4 py-3">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setFormError(null);
                          setConfirmId(null);
                          setDraft({
                            nameAr: item.nameAr,
                            nameEn: item.nameEn,
                            discountPercent: String(item.discountPercent),
                            requiresOrganizationName: item.requiresOrganizationName,
                          });
                          setEditingId(item.id);
                        }}
                      >
                        {t('edit')}
                      </Button>
                      {confirmId === item.id ? (
                        <>
                          <Button size="sm" variant="destructive" disabled={busy === item.id} onClick={() => onDelete(item.id)}>
                            {t('confirmDelete')}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setConfirmId(null)}>
                            {t('cancel')}
                          </Button>
                        </>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => setConfirmId(item.id)}>
                          {t('delete')}
                        </Button>
                      )}
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
