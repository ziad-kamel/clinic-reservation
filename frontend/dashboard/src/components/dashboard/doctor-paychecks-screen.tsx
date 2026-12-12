'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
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
import { apiFetch, ApiError } from '@/lib/api';

// One page of the doctor's own past paychecks, from GET /doctor/paychecks (card 14.5). Newest first.
type PaycheckPage = {
  page: number;
  pageSize: number;
  total: number;
  pageTotal: string;
  paychecks: {
    id: string;
    date: string;
    visitCount: number;
    appointmentVisits: number | null;
    consultationVisits: number | null;
    amount: string;
    isLocked: boolean;
  }[];
};

const PAGE_SIZE = 20;

// The doctor's own paychecks, newest first, with the visits each one covers. Only this doctor's pay is shown.
export function DoctorPaychecksScreen() {
  const t = useTranslations('doctorPaychecks');
  const tips = useTranslations('tips');
  const locale = useLocale();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaycheckPage | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    apiFetch<PaycheckPage>(`/doctor/paychecks?page=${page}&pageSize=${PAGE_SIZE}`)
      .then(setData)
      .catch((err) =>
        setError(err instanceof ApiError && err.status === 401 ? t('signIn') : t('load')),
      );
  }, [page, t]);

  const dateFormat = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  });
  const lastPage = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('hint')}</p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {!data && !error && <p className="text-sm">{t('loading')}</p>}

      {data && (
        <>
          <Card className="gap-1 px-5 py-4 sm:max-w-xs">
            <CardDescription>{t('pageTotal')}</CardDescription>
            <span className="text-2xl font-bold text-navy" dir="ltr">
              {data.pageTotal}
            </span>
          </Card>

          {data.paychecks.length === 0 ? (
            <p className="text-sm">{t('empty')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('date')}</TableHead>
                  <TableHead>{t('appointments')}</TableHead>
                  <TableHead>{t('consultations')}</TableHead>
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
                    <TableCell>{row.appointmentVisits ?? row.visitCount}</TableCell>
                    <TableCell>{row.consultationVisits ?? 0}</TableCell>
                    <TableCell className="text-end" dir="ltr">
                      {row.amount}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {data.total > PAGE_SIZE && (
            <div className="flex items-center gap-3 text-sm">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                {t('previous')}
              </Button>
              <span>{t('pageOf', { page, last: lastPage })}</span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= lastPage}
                onClick={() => setPage((p) => p + 1)}
              >
                {t('next')}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
