'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { apiFetch, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { InfoTip } from '@/components/ui/info-tip';
import { Card, CardDescription } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DateRangeFields, todayRange, type DateRange } from './manager-money-parts';

// GET /manager/money/out-totals: money out per type in the range (card 14.6). Doctor paychecks come first.
type TotalsPage = {
  from: string;
  to: string;
  total: string;
  types: { category: string; count: number; total: string }[];
};

// GET /manager/money/out-entries: each money out of one type, newest first, at most 500 listed.
type EntriesPage = {
  category: string | null;
  count: number;
  listed: number;
  truncated: boolean;
  listedTotal: string;
  entries: {
    id: string;
    date: string;
    category: string;
    who: string;
    reason: string | null;
    amount: string;
  }[];
};

// A 400 means the dates were wrong (the range is over a year, or the end is before the start).
function errorMessage(err: unknown, t: (key: 'range' | 'load') => string): string {
  return err instanceof ApiError && err.status === 400 ? t('range') : t('load');
}

// The manager's money-out page: totals per type, and a click on a type lists its money out (card 14.6).
export function ManagerMoneyOutScreen() {
  const t = useTranslations('moneyManager');
  const tMoney = useTranslations('money');
  const tips = useTranslations('tips');
  const locale = useLocale();
  const [range, setRange] = useState<DateRange>(todayRange);
  const [selected, setSelected] = useState<string | null>(null);
  const [totals, setTotals] = useState<TotalsPage | null>(null);
  const [entries, setEntries] = useState<EntriesPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const dateFormat = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  });
  const numbers = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-GB');

  const typeLabel = (category: string) =>
    category === 'doctor_paycheck' ? tMoney('doctorPaycheck') : tMoney(`categories.${category}`);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiFetch<TotalsPage>(`/manager/money/out-totals?from=${range.from}&to=${range.to}`)
      .then((result) => {
        if (!cancelled) {
          setTotals(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err, t));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [range, t]);

  useEffect(() => {
    if (!selected) {
      setEntries(null);
      return;
    }
    let cancelled = false;
    apiFetch<EntriesPage>(
      `/manager/money/out-entries?from=${range.from}&to=${range.to}&category=${selected}`,
    )
      .then((result) => {
        if (!cancelled) {
          setEntries(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err, t));
      });
    return () => {
      cancelled = true;
    };
  }, [range, selected, t]);

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-navy">{t('title')}</h1>
        <p className="text-muted-foreground">{t('hint')}</p>
      </div>

      <DateRangeFields range={range} onChange={setRange} />

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {loading && !totals && <p className="text-sm">{t('loading')}</p>}

      {totals && (
        <div className="flex flex-col gap-6" aria-busy={loading}>
          <Card className="gap-1 px-5 py-4 sm:max-w-xs">
            <CardDescription className="flex items-center gap-1.5">
              {t('total')}
              <InfoTip text={tips('moneyOut.total')} />
            </CardDescription>
            <span className="text-2xl font-bold text-navy" dir="ltr">
              {totals.total}
            </span>
          </Card>

          {totals.types.length === 0 ? (
            <p className="text-sm">{t('empty')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('type')}</TableHead>
                  <TableHead>
                    <span className="inline-flex items-center gap-1.5">
                      {t('count')}
                      <InfoTip text={tips('moneyOut.count')} placement="bottom" />
                    </span>
                  </TableHead>
                  <TableHead className="text-end">
                    <span className="inline-flex items-center gap-1.5">
                      {t('amount')}
                      <InfoTip text={tips('moneyOut.amount')} placement="bottom" />
                    </span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {totals.types.map((row) => (
                  <TableRow
                    key={row.category}
                    data-state={selected === row.category ? 'selected' : undefined}
                  >
                    <TableCell>
                      <button
                        type="button"
                        aria-pressed={selected === row.category}
                        onClick={() => setSelected(row.category)}
                        className="font-medium text-navy underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        {typeLabel(row.category)}
                      </button>
                    </TableCell>
                    <TableCell className="tabular-nums">{numbers.format(row.count)}</TableCell>
                    <TableCell className="text-end tabular-nums" dir="ltr">
                      {row.total}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {selected && entries?.category === selected && (
            <Card className="gap-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-navy">{typeLabel(selected)}</h2>
                <Button variant="outline" size="sm" onClick={() => setSelected(null)}>
                  {t('showAll')}
                </Button>
              </div>

              {entries.entries.length === 0 ? (
                <p className="text-sm">{t('empty')}</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('date')}</TableHead>
                      <TableHead>{t('who')}</TableHead>
                      <TableHead>{t('reason')}</TableHead>
                      <TableHead className="text-end">{t('amount')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {entries.entries.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>
                          {dateFormat.format(new Date(`${row.date}T00:00:00Z`))}
                        </TableCell>
                        <TableCell>{row.who}</TableCell>
                        <TableCell className="max-w-md whitespace-pre-wrap">
                          {row.reason ?? '—'}
                        </TableCell>
                        <TableCell className="text-end tabular-nums" dir="ltr">
                          {row.amount}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              {entries.truncated && (
                <p className="text-sm text-muted-foreground">
                  {t('truncated', {
                    listed: numbers.format(entries.listed),
                    count: numbers.format(entries.count),
                  })}
                </p>
              )}
              <p className="flex items-center gap-1.5 text-sm font-medium" dir="ltr">
                {t('listedTotal')}: {entries.listedTotal}
                <InfoTip text={tips('moneyOut.listedTotal')} />
              </p>
            </Card>
          )}
        </div>
      )}
    </section>
  );
}
