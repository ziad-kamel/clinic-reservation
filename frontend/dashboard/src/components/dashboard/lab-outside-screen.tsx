'use client';

import { TableSkeleton } from './loading-shapes';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { apiBlob, apiFetch, ApiError } from '@/lib/api';

type Gender = 'male' | 'female';
type Patient = { itemId: string; fullName: string; phone: string; gender: Gender | null; note: string | null };
type Group = { testId: string; nameAr: string; nameEn: string; patients: Patient[] };
type Sheet = { day: string; timezone: string; clinicName: string; groups: Group[] };

// Today in the browser's calendar, as YYYY-MM-DD. The server reads the day in the clinic's time zone.
function today(): string {
  return new Date().toLocaleDateString('en-CA');
}

// The lab-to-lab sheet (card 12.11). Lab staff pick a day, keep a note for each patient on each test that goes to
// another lab, and print the sheet to send with the blood.
export function LabOutsideScreen() {
  const t = useTranslations('labOutside');
  const locale = useLocale();
  const [day, setDay] = useState(today);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The note text as typed, per booked test. Saved notes are shown until the lab types something new.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setSheet(null);
    setDrafts({});
    apiFetch<Sheet>(`/lab/outside/report?date=${day}`)
      .then((res) => {
        if (!cancelled) setSheet(res);
      })
      .catch(() => {
        if (!cancelled) setError(t('loadError'));
      });
    return () => {
      cancelled = true;
    };
  }, [day, t]);

  const name = (group: Group) => (locale === 'ar' ? group.nameAr : group.nameEn);
  const noteOf = (patient: Patient) => drafts[patient.itemId] ?? patient.note ?? '';

  async function saveNote(patient: Patient) {
    setNoteError(null);
    setSavedId(null);
    setSavingId(patient.itemId);
    try {
      const saved = await apiFetch<{ itemId: string; note: string | null }>(
        `/lab/outside/items/${patient.itemId}/note`,
        { method: 'PUT', body: { note: noteOf(patient) } },
      );
      // Keep the saved value on the sheet, and drop the draft so the row shows what the server holds.
      setSheet((prev) =>
        prev
          ? {
              ...prev,
              groups: prev.groups.map((group) => ({
                ...group,
                patients: group.patients.map((row) =>
                  row.itemId === saved.itemId ? { ...row, note: saved.note } : row,
                ),
              })),
            }
          : prev,
      );
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[patient.itemId];
        return next;
      });
      setSavedId(patient.itemId);
    } catch (err) {
      setNoteError(err instanceof ApiError && err.status === 404 ? t('loadError') : t('noteError'));
    } finally {
      setSavingId(null);
    }
  }

  // Opens the sheet as a PDF (as the results print in card 12.7). The tab opens now, while the click is a user action.
  async function print() {
    setPrintError(null);
    setPrinting(true);
    const win = window.open('', '_blank');
    if (win) win.opener = null;
    try {
      const blob = await apiBlob(
        `/lab/outside/report.pdf?date=${day}&locale=${locale === 'ar' ? 'ar' : 'en'}`,
      );
      const url = URL.createObjectURL(blob);
      if (win) {
        win.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch {
      win?.close();
      setPrintError(t('printError'));
    } finally {
      setPrinting(false);
    }
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/lab" className="text-sm text-muted-foreground hover:underline">
          {t('back')}
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold text-navy">{t('pageTitle')}</h1>
            <p className="text-sm text-muted-foreground">{t('pageHint')}</p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm">
              {t('day')}
              <input
                type="date"
                value={day}
                onChange={(e) => e.target.value && setDay(e.target.value)}
                className="h-10 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
              />
            </label>
            <Button variant="outline" onClick={print} disabled={!sheet || printing}>
              {printing ? t('printing') : t('print')}
            </Button>
          </div>
        </div>
        {printError && (
          <p role="alert" className="text-sm text-destructive">
            {printError}
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {noteError && (
        <p role="alert" className="text-sm text-destructive">
          {noteError}
        </p>
      )}
      {!sheet && !error && <TableSkeleton label={t('loading')} columns={4} rows={5} minWidth="min-w-0" />}
      {sheet && sheet.groups.length === 0 && <p className="text-sm">{t('empty')}</p>}

      {sheet?.groups.map((group) => (
        <div key={group.testId} className="flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-sm shadow-navy/5">
          <h2 className="text-lg font-semibold text-navy">
            {name(group)} <span className="text-sm text-muted-foreground">{group.patients.length}</span>
          </h2>
          <ul className="flex flex-col gap-2">
            {group.patients.map((patient) => {
              const draft = drafts[patient.itemId];
              const dirty = draft !== undefined && draft.trim() !== (patient.note ?? '');
              return (
                <li key={patient.itemId} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="min-w-40 flex-1">
                    {patient.fullName}
                    <span className="ms-2 text-muted-foreground" dir="ltr">
                      {patient.phone}
                    </span>
                    {patient.gender && (
                      <span className="ms-2 text-muted-foreground">{t(patient.gender)}</span>
                    )}
                  </span>
                  <input
                    aria-label={`${patient.fullName} · ${t('note')}`}
                    placeholder={t('notePlaceholder')}
                    value={noteOf(patient)}
                    maxLength={500}
                    onChange={(e) => {
                      setSavedId(null);
                      setDrafts((prev) => ({ ...prev, [patient.itemId]: e.target.value }));
                    }}
                    className="w-64 h-10 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => saveNote(patient)}
                    disabled={!dirty || savingId !== null}
                  >
                    {savingId === patient.itemId ? t('saving') : t('saveNote')}
                  </Button>
                  {savedId === patient.itemId && (
                    <span className="text-xs text-muted-foreground">{t('savedNote')}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
