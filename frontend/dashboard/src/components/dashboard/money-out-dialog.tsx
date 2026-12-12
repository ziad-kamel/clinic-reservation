'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { InfoTip } from '@/components/ui/info-tip';
import { apiFetch, ApiError } from '@/lib/api';

// Money out categories, in the order the popup shows them (D-256). The doctor paycheck is a separate choice.
const CATEGORIES = [
  'clinic_essentials',
  'utilities',
  'rent',
  'staff_salary_or_advance',
  'medicine_supplies',
  'lab_supplies',
  'equipment_repair',
  'refund_to_patient',
  'patient_settlement',
  'taxes_insurance_licences',
  'other',
] as const;

type Category = (typeof CATEGORIES)[number];
type Choice = 'doctor_paycheck' | Category;

// One doctor's computed paycheck for today (card 14.2), with the paycheck already saved for today if any.
type DoctorPaycheck = {
  doctorUserId: string;
  doctorName: string;
  visitCount: number;
  appointmentCount: number;
  consultationCount: number;
  missingFeeCount: number;
  total: string;
  savedPaycheck: { id: string } | null;
};

type PaycheckList = { doctors: DoctorPaycheck[] };

const MAX_REASON = 500;

// Staff record money out for today: a doctor paycheck (confirmed from the computed list) or a typed reason (D-260).
export function MoneyOutDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const t = useTranslations('money');
  const tips = useTranslations('tips');
  const [choice, setChoice] = useState<Choice>('doctor_paycheck');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [paychecks, setPaychecks] = useState<DoctorPaycheck[] | null>(null);

  function loadPaychecks() {
    return apiFetch<PaycheckList>('/money/doctor-paychecks')
      .then((list) => setPaychecks(list.doctors))
      .catch(() => setError(t('errors.load')));
  }

  useEffect(() => {
    if (choice === 'doctor_paycheck') {
      loadPaychecks();
    }
  }, [choice]);

  function failureMessage(err: unknown): string {
    if (err instanceof ApiError && err.status === 409) return t('errors.conflict');
    if (err instanceof ApiError && err.status === 404) return t('errors.noVisits');
    if (err instanceof ApiError && err.serverMessage) return err.serverMessage;
    return t('errors.network');
  }

  async function confirmPaycheck(doctor: DoctorPaycheck) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await apiFetch('/money/doctor-paychecks/confirm', {
        method: 'POST',
        body: { doctorUserId: doctor.doctorUserId },
      });
      setNotice(t('paycheckSaved', { name: doctor.doctorName }));
      onSaved();
      await loadPaychecks();
    } catch (err) {
      setError(failureMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const value = Number(amount);
  const amountValid =
    amount.trim() !== '' &&
    Number.isFinite(value) &&
    value > 0 &&
    /^\d+(\.\d{1,2})?$/.test(amount.trim());
  const reasonRequired = choice === 'other';
  const reasonValid = !reasonRequired || reason.trim() !== '';

  async function saveMoneyOut() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await apiFetch('/money/out', {
        method: 'POST',
        body: {
          category: choice,
          amount: value,
          ...(reason.trim() ? { reason: reason.trim() } : {}),
        },
      });
      setNotice(t('saved'));
      onSaved();
      setAmount('');
      setReason('');
    } catch (err) {
      setError(failureMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside
      role="dialog"
      aria-modal="true"
      aria-label={t('title')}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-lg bg-background p-5 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold">{t('title')}</h2>
          <Button variant="outline" size="sm" onClick={onClose}>
            {t('close')}
          </Button>
        </div>

        <label className="flex flex-col gap-1 text-sm">
          {t('type')}
          <select
            value={choice}
            onChange={(e) => {
              setChoice(e.target.value as Choice);
              setError(null);
              setNotice(null);
            }}
            className="rounded-md border border-input bg-background px-3 py-2"
          >
            <option value="doctor_paycheck">{t('doctorPaycheck')}</option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {t(`categories.${category}`)}
              </option>
            ))}
          </select>
        </label>

        {choice === 'doctor_paycheck' ? (
          <section className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">{t('paycheckHint')}</p>
            {paychecks === null && !error && <p className="text-sm">{t('loading')}</p>}
            {paychecks !== null && paychecks.length === 0 && (
              <p className="text-sm">{t('noVisits')}</p>
            )}
            {paychecks?.map((doctor) => (
              <div
                key={doctor.doctorUserId}
                className="flex flex-col gap-2 rounded-md border p-3 text-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{doctor.doctorName}</span>
                  <span className="inline-flex items-center gap-1.5" dir="ltr">
                    {doctor.total}
                    <InfoTip text={tips('paychecks.amount')} />
                  </span>
                </div>
                <p className="text-muted-foreground">
                  {t('split', {
                    appointments: doctor.appointmentCount,
                    consultations: doctor.consultationCount,
                  })}
                </p>
                {doctor.missingFeeCount > 0 && (
                  <p role="alert" className="text-destructive">
                    {t('missingFee')}
                  </p>
                )}
                {doctor.savedPaycheck ? (
                  <p className="text-muted-foreground">{t('alreadySaved')}</p>
                ) : (
                  <Button
                    size="sm"
                    className="self-start"
                    disabled={busy || doctor.visitCount === 0 || doctor.missingFeeCount > 0}
                    onClick={() => confirmPaycheck(doctor)}
                  >
                    {t('confirmPaycheck')}
                  </Button>
                )}
              </div>
            ))}
          </section>
        ) : (
          <section className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm">
              {t('amount')}
              <input
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                dir="ltr"
                className="rounded-md border border-input bg-background px-3 py-2"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {reasonRequired ? t('reasonRequired') : t('reason')}
              <textarea
                value={reason}
                maxLength={MAX_REASON}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                className="rounded-md border border-input bg-background px-3 py-2"
              />
            </label>
            <Button
              className="self-start"
              disabled={busy || !amountValid || !reasonValid}
              onClick={saveMoneyOut}
            >
              {busy ? t('saving') : t('save')}
            </Button>
          </section>
        )}

        {notice && (
          <p role="status" className="text-sm text-navy">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </aside>
  );
}
