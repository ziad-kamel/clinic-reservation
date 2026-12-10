'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { apiFetch } from '@/lib/api';
import { Card, CardDescription } from '@/components/ui/card';

// Shape returned by GET /money/cash-position (card 14.4, D-261). Amounts are strings with two places.
type CashPosition = {
  moneyIn: { patients: string; labs: string; otherIncome: string; total: string };
  moneyOut: { change: string; byCategory: Record<string, string>; total: string };
  net: string;
};

// Today's cash position: money in, money out and the difference (card 14.4).
export function MoneyCashSummary({ refreshKey }: { refreshKey: number }) {
  const t = useTranslations('money.cash');
  const [position, setPosition] = useState<CashPosition | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<CashPosition>('/money/cash-position')
      .then((value) => {
        setPosition(value);
        setError(null);
      })
      .catch(() => setError(t('load')));
  }, [refreshKey, t]);

  if (error) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {error}
      </p>
    );
  }
  if (!position) {
    return <p className="text-sm">{t('loading')}</p>;
  }

  const categoryRows = Object.entries(position.moneyOut.byCategory);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">{t('today')}</p>
      <ul className="grid gap-3 sm:grid-cols-3">
        <li>
          <Card className="gap-1 px-5 py-4">
            <CardDescription>{t('in')}</CardDescription>
            <span className="text-2xl font-bold text-navy" dir="ltr">
              {position.moneyIn.total}
            </span>
          </Card>
        </li>
        <li>
          <Card className="gap-1 px-5 py-4">
            <CardDescription>{t('out')}</CardDescription>
            <span className="text-2xl font-bold text-navy" dir="ltr">
              {position.moneyOut.total}
            </span>
          </Card>
        </li>
        <li>
          <Card className="gap-1 px-5 py-4">
            <CardDescription>{t('net')}</CardDescription>
            <span className="text-2xl font-bold text-navy" dir="ltr">
              {position.net}
            </span>
          </Card>
        </li>
      </ul>
      <dl className="grid grid-cols-2 gap-1 text-sm sm:max-w-md">
        <dt className="text-muted-foreground">{t('patients')}</dt>
        <dd className="text-end" dir="ltr">
          {position.moneyIn.patients}
        </dd>
        <dt className="text-muted-foreground">{t('labs')}</dt>
        <dd className="text-end" dir="ltr">
          {position.moneyIn.labs}
        </dd>
        <dt className="text-muted-foreground">{t('otherIncome')}</dt>
        <dd className="text-end" dir="ltr">
          {position.moneyIn.otherIncome}
        </dd>
        <dt className="text-muted-foreground">{t('change')}</dt>
        <dd className="text-end" dir="ltr">
          {position.moneyOut.change}
        </dd>
        {categoryRows.map(([category, amount]) => (
          <div key={category} className="contents">
            <dt className="text-muted-foreground">
              {category === 'doctor_paycheck' ? t('doctorPaycheck') : t(`categories.${category}`)}
            </dt>
            <dd className="text-end" dir="ltr">
              {amount}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
