'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';

export type PriceBreakdown = {
  doctorPrice: number;
  typeDiscountPercent: number;
  typeDiscountAmount: number;
  offerDiscountPercent: number;
  offerDiscountAmount: number;
  finalPrice: number;
};

type Receipt = {
  clinicName: string;
  timeZone: string;
  startsAt: string;
  kind: 'appointment' | 'consultation';
  queueNumber: number | null;
  patientName: string;
  doctorName: string;
  breakdown: PriceBreakdown;
  finalPrice: number;
  amountPaid: number | null;
  changeGiven: number | null;
  paidAt: string | null;
};

const money = (n: number) => n.toFixed(2);

/** The price steps: doctor price, each discount on its own line, then the total. Used by the dialog and the receipt. */
function BreakdownRows({ b, t }: { b: PriceBreakdown; t: (key: string, values?: Record<string, string | number>) => string }) {
  return (
    <>
      <dt>{t('doctorPrice')}</dt>
      <dd className="text-end">{money(b.doctorPrice)}</dd>
      {b.typeDiscountAmount > 0 && (
        <>
          <dt>{t('patientDiscount', { percent: b.typeDiscountPercent })}</dt>
          <dd className="text-end">-{money(b.typeDiscountAmount)}</dd>
        </>
      )}
      {b.offerDiscountAmount > 0 && (
        <>
          <dt>{t('offerDiscount', { percent: b.offerDiscountPercent })}</dt>
          <dd className="text-end">-{money(b.offerDiscountAmount)}</dd>
        </>
      )}
      <dt className="font-medium">{t('totalToPay')}</dt>
      <dd className="text-end font-medium">{money(b.finalPrice)}</dd>
    </>
  );
}

// Records the full payment for one visit before it starts (card 10.8, D-207), then shows the receipt to print.
// The price steps are the same on the dialog and on the receipt. The receipt is one narrow layout for thermal and A4.
export function PaymentDialog({
  visit,
  onClose,
}: {
  visit: { id: string; patientName: string; breakdown: PriceBreakdown };
  onClose: () => void;
}) {
  const t = useTranslations('payment');
  const locale = useLocale();
  const total = visit.breakdown.finalPrice;
  const [amount, setAmount] = useState(total.toFixed(2));
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const paid = Number(amount);
  const valid = Number.isFinite(paid) && paid >= total;
  const change = valid ? Math.round((paid - total) * 100) / 100 : 0;
  const remaining = valid ? 0 : Math.round((total - paid) * 100) / 100;

  async function save() {
    setError(null);
    setBusy(true);
    try {
      await apiFetch(`/staff/appointments/${visit.id}/payment`, { method: 'POST', body: { amountPaid: paid } });
      setReceipt(await apiFetch<Receipt>(`/staff/appointments/${visit.id}/receipt`));
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setError(t('errors.conflict'));
      else if (err instanceof ApiError && err.status === 400) setError(t('errors.short'));
      else setError(t('errors.network'));
    } finally {
      setBusy(false);
    }
  }

  const when = receipt
    ? new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
        dateStyle: 'medium',
        timeStyle: 'short',
        hour12: true,
        timeZone: receipt.timeZone,
      }).format(new Date(receipt.startsAt))
    : '';

  return (
    <aside role="dialog" aria-label={t('title')} className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
      <div className="flex w-full max-w-md flex-col gap-4 rounded-lg bg-background p-5 shadow-lg print:max-w-[80mm] print:border-0 print:p-0 print:shadow-none">
        {!receipt ? (
          <>
            <h2 className="text-lg font-semibold">{t('title')}</h2>
            <p className="text-sm">{visit.patientName}</p>
            <dl className="grid grid-cols-2 gap-1 text-sm">
              <BreakdownRows b={visit.breakdown} t={t} />
            </dl>
            <dl className="grid grid-cols-2 gap-1 border-t pt-3 text-sm">
              <dt className="text-muted-foreground">{t('remaining')}</dt>
              <dd>{money(remaining)}</dd>
              <dt className="text-muted-foreground">{t('change')}</dt>
              <dd>{money(change)}</dd>
            </dl>
            <label className="flex flex-col gap-1 text-sm">
              {t('amountPaid')}
              <input
                type="number"
                inputMode="decimal"
                min={total}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                dir="ltr"
                className="rounded-md border border-input bg-background px-3 py-2"
              />
            </label>
            <p className="text-xs text-muted-foreground">{t('fullOnly')}</p>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button onClick={save} disabled={busy || !valid}>{busy ? t('saving') : t('save')}</Button>
              <Button variant="outline" onClick={onClose}>{t('cancel')}</Button>
            </div>
          </>
        ) : (
          <>
            {/* Print only the receipt: hide the rest of the page while printing. */}
            <style>{`@media print { body * { visibility: hidden; } #receipt, #receipt * { visibility: visible; } #receipt { position: absolute; inset: 0; width: 80mm; margin: 0 auto; } }`}</style>
            <div className="flex flex-col gap-2 text-center text-sm" id="receipt">
              <p className="font-semibold">{receipt.clinicName}</p>
              <p>{t('receipt.title')}</p>
              <p>{when}</p>
              {receipt.queueNumber !== null && <p>{t('receipt.queue', { number: receipt.queueNumber })}</p>}
              <p>{receipt.patientName}</p>
              <p>{receipt.doctorName}</p>
              <p>{t(`kind.${receipt.kind}`)}</p>
              <dl className="grid grid-cols-2 gap-1 text-start">
                <BreakdownRows b={receipt.breakdown} t={t} />
                <dt>{t('receipt.paid')}</dt>
                <dd className="text-end">{money(receipt.amountPaid ?? 0)}</dd>
                <dt>{t('receipt.change')}</dt>
                <dd className="text-end">{money(receipt.changeGiven ?? 0)}</dd>
              </dl>
            </div>
            <div className="flex gap-2 print:hidden">
              <Button onClick={() => window.print()}>{t('receipt.print')}</Button>
              <Button variant="outline" onClick={onClose}>{t('receipt.done')}</Button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
