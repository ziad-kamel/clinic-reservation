'use client';

import { useTranslations } from 'next-intl';

export type DateRange = { from: string; to: string };

// A YYYY-MM-DD date in the browser's local calendar.
export function localDate(value: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

// The manager's money pages start on today (card 14.6), the same as the backend default.
export function todayRange(): DateRange {
  const today = localDate(new Date());
  return { from: today, to: today };
}

// The two date boxes of a money page. The end date cannot be before the start date.
export function DateRangeFields({
  range,
  onChange,
}: {
  range: DateRange;
  onChange: (range: DateRange) => void;
}) {
  const t = useTranslations('moneyManager');
  const dateClass =
    'h-11 rounded-xl border border-input bg-background px-3 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none';
  return (
    <form
      className="flex flex-wrap items-end gap-4 rounded-2xl border bg-card p-5 shadow-sm shadow-navy/5"
      onSubmit={(e) => e.preventDefault()}
    >
      <label className="flex flex-col gap-1 text-sm">
        {t('from')}
        <input
          type="date"
          dir="ltr"
          value={range.from}
          max={range.to}
          onChange={(e) => e.target.value && onChange({ ...range, from: e.target.value })}
          className={dateClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        {t('to')}
        <input
          type="date"
          dir="ltr"
          value={range.to}
          min={range.from}
          onChange={(e) => e.target.value && onChange({ ...range, to: e.target.value })}
          className={dateClass}
        />
      </label>
    </form>
  );
}
