'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Card, CardDescription } from '@/components/ui/card';
import { InfoTip } from '@/components/ui/info-tip';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { apiFetch } from '@/lib/api';

// GET /manager/money/paychecks: the doctor paychecks saved in the range, newest first (card 14.6).
type PaycheckList = {
  totalAmount: string;
  paychecks: {
    id: string;
    date: string;
    doctorName: string;
    visitCount: number;
    appointmentVisits: number | null;
    consultationVisits: number | null;
    amount: string;
    isLocked: boolean;
  }[];
};

// The doctor paychecks card on the manager dashboard. It follows the dashboard's date range.
export function ManagerPaychecks({ from, to }: { from: string; to: string }) {
  const t = useTranslations('moneyManager.paychecks');
  const tips = useTranslations('tips');
  const locale = useLocale();
  const [data, setData] = useState<PaycheckList | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<PaycheckList>(`/manager/money/paychecks?from=${from}&to=${to}`)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setError(t('load'));
      });
    return () => {
      cancelled = true;
    };
  }, [from, to, t]);

  const dateFormat = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  });

  return (
    <Card className="gap-0 p-6">
      <h2 className="text-lg font-semibold text-navy">{t('title')}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t('hint')}</p>

      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}

      {data && data.paychecks.length === 0 && (
        <p className="mt-4 text-sm text-muted-foreground">{t('empty')}</p>
      )}

      {data && data.paychecks.length > 0 && (
        <>
          <Table className="mt-4">
            <TableHeader>
              <TableRow>
                <TableHead>{t('date')}</TableHead>
                <TableHead>{t('doctor')}</TableHead>
                <TableHead>{t('appointments')}</TableHead>
                <TableHead>{t('consultations')}</TableHead>
                <TableHead>{t('status')}</TableHead>
                <TableHead className="text-end">
                  <span className="inline-flex items-center gap-1.5">
                    {t('amount')}
                    <InfoTip text={tips('paychecks.amount')} placement="bottom" />
                  </span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.paychecks.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{dateFormat.format(new Date(`${row.date}T00:00:00Z`))}</TableCell>
                  <TableCell>{row.doctorName}</TableCell>
                  <TableCell>{row.appointmentVisits ?? row.visitCount}</TableCell>
                  <TableCell>{row.consultationVisits ?? 0}</TableCell>
                  <TableCell>{row.isLocked ? t('locked') : t('saved')}</TableCell>
                  <TableCell className="text-end tabular-nums" dir="ltr">
                    {row.amount}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <CardDescription className="mt-4 flex items-center justify-end gap-2">
            {t('total')}:{' '}
            <span className="font-semibold text-navy tabular-nums" dir="ltr">
              {data.totalAmount}
            </span>
            <InfoTip text={tips('paychecks.total')} />
          </CardDescription>
        </>
      )}
    </Card>
  );
}
