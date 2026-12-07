'use client';

import { DetailSkeleton } from './loading-shapes';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiError } from '@/lib/api';

type ReceiptItem = {
  nameAr: string;
  nameEn: string;
  price: number;
  typeDiscount: number;
  offerDiscount: number;
  finalPrice: number;
};

type LabReceipt = {
  clinicName: string;
  timeZone: string;
  createdAt: string;
  patientName: string;
  patientPhone: string;
  items: ReceiptItem[];
  finalPrice: number;
  paid: boolean;
  amountPaid: number | null;
  changeGiven: number | null;
  paidAt: string | null;
};

const money = (n: number) => n.toFixed(2);
const toCents = (n: number) => Math.round(n * 100);

// A lab booking's receipt (card 12.5, D-240, D-241). Two separate actions: 'pay' records the full payment, and
// 'print' prints the receipt. Each opens its own dialog, so payment and printing are never one button.
export function LabReceiptDialog({
  mode,
  receiptUrl,
  payUrl,
  onClose,
}: {
  mode: 'pay' | 'print';
  receiptUrl: string;
  payUrl: string;
  onClose: () => void;
}) {
  const t = useTranslations('labReceipt');
  const locale = useLocale();
  const [receipt, setReceipt] = useState<LabReceipt | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNow, setSavedNow] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setReceipt(null);
    setLoadError(false);
    apiFetch<LabReceipt>(receiptUrl)
      .then((data) => {
        if (cancelled) return;
        setReceipt(data);
        setAmount(data.finalPrice.toFixed(2));
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [receiptUrl]);

  const total = receipt?.finalPrice ?? 0;
  const paidValue = Number(amount);
  const valid = Number.isFinite(paidValue) && toCents(paidValue) >= toCents(total);
  const change = valid ? (toCents(paidValue) - toCents(total)) / 100 : 0;

  async function save() {
    setError(null);
    setBusy(true);
    try {
      await apiFetch(payUrl, { method: 'POST', body: { amountPaid: Number(amount) } });
      setSavedNow(true);
      setReceipt(await apiFetch<LabReceipt>(receiptUrl));
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setError(t('errors.paid'));
      else if (err instanceof ApiError && err.status === 400) setError(t('errors.short'));
      else setError(t('errors.payment'));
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
      }).format(new Date(receipt.createdAt))
    : '';
  const name = (item: ReceiptItem) => (locale === 'ar' ? item.nameAr : item.nameEn);

  return (
    <aside role="dialog" aria-label={mode === 'pay' ? t('payTitle') : t('title')} className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-full w-full max-w-md flex-col gap-4 overflow-y-auto rounded-lg bg-background p-5 shadow-lg print:max-w-[80mm] print:border-0 print:p-0 print:shadow-none">
        {loadError && <p role="alert" className="text-sm text-destructive">{t('errors.load')}</p>}
        {!receipt && !loadError && <DetailSkeleton label={t('loading')} fields={4} />}
        {receipt && (
          <>
            {/* Print only the receipt: hide the rest of the page while printing. */}
            <style>{`@media print { body * { visibility: hidden; } #lab-receipt, #lab-receipt * { visibility: visible; } #lab-receipt { position: absolute; inset: 0; width: 80mm; margin: 0 auto; } }`}</style>
            <div id="lab-receipt" className="flex flex-col gap-2 text-sm">
              <p className="text-center font-semibold">{receipt.clinicName}</p>
              <p className="text-center">{t('title')}</p>
              <p className="text-center">{when}</p>
              <p className="text-center">{receipt.patientName}</p>
              <ul className="flex flex-col gap-1 border-t pt-2">
                {receipt.items.map((item, index) => (
                  <li key={index} className="flex flex-col">
                    <span className="flex justify-between gap-2">
                      <span>{name(item)}</span>
                      <span>{money(item.finalPrice)}</span>
                    </span>
                    {(item.typeDiscount > 0 || item.offerDiscount > 0) && (
                      <span className="flex flex-col text-xs text-muted-foreground">
                        <span className="flex justify-between">
                          <span>{t('price')}</span>
                          <span>{money(item.price)}</span>
                        </span>
                        {item.typeDiscount > 0 && (
                          <span className="flex justify-between">
                            <span>{t('typeDiscount')}</span>
                            <span>-{money(item.typeDiscount)}</span>
                          </span>
                        )}
                        {item.offerDiscount > 0 && (
                          <span className="flex justify-between">
                            <span>{t('offerDiscount')}</span>
                            <span>-{money(item.offerDiscount)}</span>
                          </span>
                        )}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <dl className="grid grid-cols-2 gap-1 border-t pt-2">
                <dt className="font-semibold">{t('total')}</dt>
                <dd className="text-end font-semibold">{money(receipt.finalPrice)}</dd>
                {receipt.paid && (
                  <>
                    <dt>{t('paid')}</dt>
                    <dd className="text-end">{money(receipt.amountPaid ?? 0)}</dd>
                    <dt>{t('change')}</dt>
                    <dd className="text-end">{money(receipt.changeGiven ?? 0)}</dd>
                  </>
                )}
              </dl>
              {!receipt.paid && <p className="pt-2 text-center font-medium">{t('unpaid')}</p>}
            </div>

            {mode === 'pay' && !receipt.paid && (
              <div className="flex flex-col gap-3 border-t pt-3 print:hidden">
                <h3 className="text-sm font-semibold">{t('payTitle')}</h3>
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
                <p className="text-sm">
                  {t('change')}: {money(change)}
                </p>
                <p className="text-xs text-muted-foreground">{t('fullOnly')}</p>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <Button onClick={save} disabled={busy || !valid}>
                  {busy ? t('saving') : t('save')}
                </Button>
              </div>
            )}

            {mode === 'pay' && receipt.paid && (
              <p role="status" className="border-t pt-3 text-sm font-medium print:hidden">
                {savedNow ? t('payDone') : t('paidAlready')}
              </p>
            )}

            <div className="flex gap-2 print:hidden">
              {mode === 'print' && (
                <Button onClick={() => window.print()}>{t('print')}</Button>
              )}
              <Button variant="outline" onClick={onClose}>
                {t('done')}
              </Button>
            </div>
          </>
        )}
        {!receipt && (
          <div className="flex gap-2 print:hidden">
            <Button variant="outline" onClick={onClose}>
              {t('done')}
            </Button>
          </div>
        )}
      </div>
    </aside>
  );
}
