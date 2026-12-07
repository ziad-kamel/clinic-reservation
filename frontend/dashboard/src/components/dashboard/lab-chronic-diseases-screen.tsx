'use client';

import { ListRowsSkeleton } from './loading-shapes';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { apiFetch, ApiError } from '@/lib/api';

type Disease = { id: string; nameAr: string; nameEn: string; active: boolean };

// The lab's chronic disease list (card 12.12). Lab staff add, change, remove and put back diseases. A removed disease is
// not offered on new bookings, but past bookings keep it.
export function LabChronicDiseasesScreen() {
  const t = useTranslations('labChronic');
  const [items, setItems] = useState<Disease[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [adding, setAdding] = useState(false);
  // Names as typed, per disease, until the lab saves them.
  const [drafts, setDrafts] = useState<Record<string, { nameEn: string; nameAr: string }>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  function load() {
    apiFetch<{ items: Disease[] }>('/lab/chronic-diseases/manage')
      .then((res) => {
        setItems(res.items);
        setError(null);
      })
      .catch(() => setError(t('errors.load')));
  }

  useEffect(() => {
    load();
  }, [t]);

  function refusedMessage(err: unknown): string {
    return err instanceof ApiError && err.status === 409 ? t('errors.duplicate') : t('errors.save');
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setAdding(true);
    try {
      await apiFetch('/lab/chronic-diseases', {
        method: 'POST',
        body: { nameEn: nameEn.trim(), nameAr: nameAr.trim() },
      });
      setNameEn('');
      setNameAr('');
      load();
    } catch (err) {
      setError(refusedMessage(err));
    } finally {
      setAdding(false);
    }
  }

  async function run(id: string, request: () => Promise<unknown>) {
    setError(null);
    setBusyId(id);
    try {
      await request();
      load();
    } catch (err) {
      setError(refusedMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  function save(disease: Disease) {
    const draft = drafts[disease.id] ?? { nameEn: disease.nameEn, nameAr: disease.nameAr };
    return run(disease.id, async () => {
      await apiFetch(`/lab/chronic-diseases/${disease.id}`, {
        method: 'PUT',
        body: { nameEn: draft.nameEn.trim(), nameAr: draft.nameAr.trim() },
      });
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[disease.id];
        return next;
      });
    });
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/lab" className="text-sm text-muted-foreground hover:underline">
          {t('back')}
        </Link>
        <h1 className="text-2xl font-semibold text-navy">{t('pageTitle')}</h1>
        <p className="text-sm text-muted-foreground">{t('pageHint')}</p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {!items && !error && <ListRowsSkeleton label={t('loading')} count={4} />}
      {items && items.length === 0 && <p className="text-sm">{t('empty')}</p>}

      {items && (
        <ul className="flex flex-col gap-2">
          {items.map((disease) => {
            const draft = drafts[disease.id] ?? { nameEn: disease.nameEn, nameAr: disease.nameAr };
            const dirty = draft.nameEn !== disease.nameEn || draft.nameAr !== disease.nameAr;
            return (
              <li
                key={disease.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3 text-sm"
              >
                <input
                  aria-label={t('nameEn')}
                  value={draft.nameEn}
                  onChange={(e) =>
                    setDrafts((prev) => ({ ...prev, [disease.id]: { ...draft, nameEn: e.target.value } }))
                  }
                  className="w-48 h-10 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
                />
                <input
                  aria-label={t('nameAr')}
                  value={draft.nameAr}
                  onChange={(e) =>
                    setDrafts((prev) => ({ ...prev, [disease.id]: { ...draft, nameAr: e.target.value } }))
                  }
                  className="w-48 h-10 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
                />
                {disease.active ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => save(disease)}
                      disabled={!dirty || busyId !== null}
                    >
                      {busyId === disease.id ? t('saving') : t('save')}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        run(disease.id, () =>
                          apiFetch(`/lab/chronic-diseases/${disease.id}`, { method: 'DELETE' }),
                        )
                      }
                      disabled={busyId !== null}
                    >
                      {t('remove')}
                    </Button>
                  </>
                ) : (
                  <>
                    <span className="text-muted-foreground">{t('removed')}</span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        run(disease.id, () =>
                          apiFetch(`/lab/chronic-diseases/${disease.id}/restore`, { method: 'POST' }),
                        )
                      }
                      disabled={busyId !== null}
                    >
                      {t('restore')}
                    </Button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <form onSubmit={add} className="flex flex-wrap items-end gap-3 rounded-2xl border bg-card p-5 shadow-sm shadow-navy/5 text-sm">
        <label className="flex flex-col gap-1">
          {t('nameEn')}
          <input
            required
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            maxLength={100}
            className="w-48 h-10 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
          />
        </label>
        <label className="flex flex-col gap-1">
          {t('nameAr')}
          <input
            required
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            maxLength={100}
            className="w-48 h-10 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
          />
        </label>
        <Button type="submit" disabled={adding}>
          {adding ? t('saving') : t('add')}
        </Button>
      </form>
    </section>
  );
}
