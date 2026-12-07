'use client';

import { DetailSkeleton } from './loading-shapes';
import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { apiBlob, apiFetch, ApiError } from '@/lib/api';

type LineKind = 'structured' | 'free_text';

type Item = {
  id: string;
  position: number;
  kind: LineKind;
  medicine: string | null;
  dosage: string | null;
  frequency: string | null;
  duration: string | null;
  freeText: string | null;
};

type Prescription = {
  id: string;
  writtenAt: string;
  editableUntil: string;
  editable: boolean;
  doctor: { id: string; name: string };
  items: Item[];
};

type VisitResponse = {
  appointment: {
    id: string;
    startsAt: string;
    status: string;
    complaint: string;
    patient: { id: string; name: string };
  };
  canPrescribe: boolean;
  canComplete: boolean;
  canUndo: boolean;
  prescription: Prescription | null;
};

// A line on the editor. The key only keeps React rows apart while the doctor reorders them.
type Line = {
  key: number;
  kind: LineKind;
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
  text: string;
};

const MAX_LINES = 30;
let nextKey = 1;

function blankLine(kind: LineKind): Line {
  return { key: nextKey++, kind, medicine: '', dosage: '', frequency: '', duration: '', text: '' };
}

function lineFromItem(item: Item): Line {
  return {
    key: nextKey++,
    kind: item.kind,
    medicine: item.medicine ?? '',
    dosage: item.dosage ?? '',
    frequency: item.frequency ?? '',
    duration: item.duration ?? '',
    text: item.freeText ?? '',
  };
}

// Writes or changes the prescription for one visit. The author can change it for 24 hours; after that it is read-only.
export function PrescriptionEditorScreen({ appointmentId }: Readonly<{ appointmentId: string }>) {
  const t = useTranslations('prescriptions');
  const tBookings = useTranslations('bookings');
  const locale = useLocale();
  const [data, setData] = useState<VisitResponse | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<VisitResponse>(
        `/doctor/appointments/${appointmentId}/prescription`,
      );
      setData(res);
      setLines(
        res.prescription ? res.prescription.items.map(lineFromItem) : [blankLine('structured')],
      );
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof ApiError && err.status === 404 ? t('errors.notFound') : t('errors.network'),
      );
    }
  }, [appointmentId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const readOnly =
    !data || !data.canPrescribe || (data.prescription !== null && !data.prescription.editable);

  function update(key: number, patch: Partial<Line>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  }

  function move(index: number, direction: -1 | 1) {
    setLines((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function remove(key: number) {
    setLines((current) => current.filter((line) => line.key !== key));
  }

  // Switching a line between a medicine and free text keeps the text the doctor already typed.
  function toggleKind(line: Line) {
    update(line.key, { kind: line.kind === 'structured' ? 'free_text' : 'structured' });
  }

  async function save() {
    setSaveError(null);
    setSaved(false);
    if (lines.length === 0) {
      setSaveError(t('errors.empty'));
      return;
    }
    const payload = {
      lines: lines.map((line) =>
        line.kind === 'free_text'
          ? { kind: 'free_text', text: line.text }
          : {
              kind: 'structured',
              medicine: line.medicine,
              dosage: line.dosage,
              frequency: line.frequency,
              duration: line.duration,
            },
      ),
    };
    setBusy(true);
    try {
      if (data?.prescription) {
        await apiFetch(`/doctor/prescriptions/${data.prescription.id}`, {
          method: 'PUT',
          body: payload,
        });
      } else {
        await apiFetch(`/doctor/appointments/${appointmentId}/prescription`, {
          method: 'POST',
          body: payload,
        });
      }
      setSaved(true);
      await load();
    } catch (err) {
      setSaveError(explain(err));
    } finally {
      setBusy(false);
    }
  }

  // Marks the visit completed (card 4.4). The page reloads so the status shows the new state.
  async function completeVisit() {
    await changeVisit('complete', t('errors.completeConflict'));
  }

  // Moves a completed visit of today back to confirmed (card 2, D-224).
  async function undoVisit() {
    await changeVisit('undo-complete', t('errors.undoConflict'));
  }

  async function changeVisit(action: 'complete' | 'undo-complete', conflictText: string) {
    setSaveError(null);
    setBusy(true);
    try {
      await apiFetch(`/doctor/appointments/${appointmentId}/${action}`, { method: 'POST' });
      await load();
    } catch (err) {
      setSaveError(
        err instanceof ApiError && err.status === 409 ? conflictText : t('errors.network'),
      );
    } finally {
      setBusy(false);
    }
  }

  // Opens the printable prescription. The tab opens now, while the click is still a user action.
  async function onPrint(id: string) {
    setSaveError(null);
    const win = window.open('', '_blank');
    if (win) win.opener = null;
    try {
      const blob = await apiBlob(
        `/prescriptions/${id}/pdf?locale=${locale === 'ar' ? 'ar' : 'en'}`,
      );
      const url = URL.createObjectURL(blob);
      if (win) {
        win.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch (err) {
      win?.close();
      setSaveError(
        err instanceof ApiError && err.status === 503
          ? t('errors.printUnavailable')
          : t('errors.print'),
      );
    }
  }

  function explain(err: unknown): string {
    if (err instanceof ApiError) {
      if (err.status === 403) return t('errors.locked');
      if (err.status === 409) return t('errors.conflict');
      if (err.status === 400) return t('errors.invalid');
      if (err.status === 404) return t('errors.notFound');
    }
    return t('errors.network');
  }

  if (loadError) {
    return (
      <section className="flex flex-col gap-4">
        <Link href="/today" className="text-sm text-primary underline">
          {t('back')}
        </Link>
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      </section>
    );
  }
  if (!data) {
    return <DetailSkeleton label={t('loading')} fields={4} />;
  }

  const { appointment, prescription } = data;
  const dateText = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short', hour12: true,
  }).format(new Date(appointment.startsAt));

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link href="/today" className="text-sm text-primary underline">
          {t('back')}
        </Link>
        <h1 className="text-2xl font-semibold">{t('title', { name: appointment.patient.name })}</h1>
        <p className="text-sm text-muted-foreground">
          {dateText} ·{' '}
          {tBookings(`status.${appointment.status === 'no_show' ? 'noShow' : appointment.status}`)}
        </p>
        <p className="text-sm">
          {t('complaint')}: {appointment.complaint}
        </p>
      </div>

      {!data.canPrescribe && <p className="text-muted-foreground">{t('notYet')}</p>}
      {prescription && !prescription.editable && (
        <p className="text-sm text-muted-foreground">
          {t('lockedNote', {
            until: new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
              dateStyle: 'medium',
              timeStyle: 'short', hour12: true,
            }).format(new Date(prescription.editableUntil)),
          })}
        </p>
      )}
      {prescription && prescription.editable && (
        <p className="text-sm text-muted-foreground">
          {t('editableNote', {
            until: new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
              dateStyle: 'medium',
              timeStyle: 'short', hour12: true,
            }).format(new Date(prescription.editableUntil)),
          })}
        </p>
      )}

      <ol className="flex flex-col gap-3">
        {lines.map((line, index) => (
          <li key={line.key} className="flex flex-col gap-3 rounded-lg border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">
                {t('line', { number: index + 1 })} · {t(`kind.${line.kind}`)}
              </span>
              {!readOnly && (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => toggleKind(line)}>
                    {line.kind === 'structured' ? t('toggle.toFreeText') : t('toggle.toMedicine')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    {t('move.up')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={index === lines.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    {t('move.down')}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => remove(line.key)}>
                    {t('remove')}
                  </Button>
                </div>
              )}
            </div>

            {line.kind === 'structured' ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label={t('fields.medicine')}
                  value={line.medicine}
                  readOnly={readOnly}
                  maxLength={120}
                  onChange={(v) => update(line.key, { medicine: v })}
                />
                <Field
                  label={t('fields.dosage')}
                  value={line.dosage}
                  readOnly={readOnly}
                  maxLength={80}
                  onChange={(v) => update(line.key, { dosage: v })}
                />
                <Field
                  label={t('fields.frequency')}
                  value={line.frequency}
                  readOnly={readOnly}
                  maxLength={80}
                  onChange={(v) => update(line.key, { frequency: v })}
                />
                <Field
                  label={t('fields.duration')}
                  value={line.duration}
                  readOnly={readOnly}
                  maxLength={80}
                  onChange={(v) => update(line.key, { duration: v })}
                />
              </div>
            ) : (
              <Field
                label={t('fields.text')}
                value={line.text}
                readOnly={readOnly}
                maxLength={500}
                multiline
                onChange={(v) => update(line.key, { text: v })}
              />
            )}
          </li>
        ))}
      </ol>

      {!readOnly && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={lines.length >= MAX_LINES}
            onClick={() => setLines((c) => [...c, blankLine('structured')])}
          >
            {t('add.medicine')}
          </Button>
          <Button
            variant="outline"
            disabled={lines.length >= MAX_LINES}
            onClick={() => setLines((c) => [...c, blankLine('free_text')])}
          >
            {t('add.text')}
          </Button>
        </div>
      )}

      {saveError && (
        <p role="alert" className="text-sm text-destructive">
          {saveError}
        </p>
      )}
      {saved && <p className="text-sm text-muted-foreground">{t('saved')}</p>}

      <div className="flex flex-wrap gap-2">
        {!readOnly && (
          <Button disabled={busy} onClick={save}>
            {busy ? t('saving') : prescription ? t('save.update') : t('save.create')}
          </Button>
        )}
        {data.canComplete && (
          <Button variant="outline" disabled={busy} onClick={completeVisit}>
            {t('completeVisit')}
          </Button>
        )}
        {data.canUndo && (
          <Button variant="outline" disabled={busy} onClick={undoVisit}>
            {t('undoVisit')}
          </Button>
        )}
        {prescription && (
          <Button variant="outline" onClick={() => onPrint(prescription.id)}>
            {t('print')}
          </Button>
        )}
        <Link
          href={`/today/${appointment.patient.id}/prescriptions`}
          className="rounded-md border px-3 py-2 text-sm hover:bg-muted"
        >
          {t('allPrescriptions')}
        </Link>
      </div>
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  readOnly,
  maxLength,
  multiline = false,
}: Readonly<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  readOnly: boolean;
  maxLength: number;
  multiline?: boolean;
}>) {
  const common = {
    value,
    readOnly,
    maxLength,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value),
    className: 'rounded-md border bg-background px-3 py-2 text-sm read-only:opacity-70',
  };
  return (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      {multiline ? <textarea rows={3} {...common} /> : <input {...common} />}
    </label>
  );
}
