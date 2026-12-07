import { useId, useState } from 'react';
import { cn } from '@/lib/utils';

export type ScheduleWindow = { weekday: number; startMinute: number; endMinute: number };

// Weekday name for 0 = Sunday ... 6 = Saturday. 2024-01-07 was a Sunday.
function dayName(weekday: number, locale: string, style: 'short' | 'long') {
  return new Intl.DateTimeFormat(locale, { weekday: style, timeZone: 'UTC' }).format(
    new Date(Date.UTC(2024, 0, 7 + weekday)),
  );
}

// Minutes from local midnight (540 = 9:00) as a clock time, Latin digits to match the prices.
function clockTime(minute: number, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
    numberingSystem: 'latn',
  }).format(new Date(Date.UTC(2024, 0, 1, 0, minute)));
}

/**
 * The week as seven fixed day chips (working days in teal). The times open in a tooltip: on hover on a
 * laptop, and on a tap on a phone, where there is no hover. Tapping again closes it.
 */
export function WorkingDays({
  schedule,
  locale,
  label,
  emptyLabel,
}: {
  schedule: ScheduleWindow[];
  locale: string;
  label: string;
  emptyLabel: string;
}) {
  const tipId = useId();
  const [open, setOpen] = useState(false);
  const byDay = new Map<number, ScheduleWindow[]>();
  for (const w of schedule) byDay.set(w.weekday, [...(byDay.get(w.weekday) ?? []), w]);
  const days = [0, 1, 2, 3, 4, 5, 6];

  return (
    <div className="group relative flex flex-col gap-2">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={tipId}
        onClick={() => setOpen((o) => !o)}
        className="grid grid-cols-7 gap-1 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {days.map((weekday) => (
          <span
            key={weekday}
            className={cn(
              'rounded-md py-1.5 text-center text-xs font-medium',
              byDay.has(weekday) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground/60',
            )}
          >
            {dayName(weekday, locale, 'short')}
          </span>
        ))}
      </button>
      <div
        id={tipId}
        role="region"
        aria-label={label}
        className={cn(
          'absolute start-0 end-0 top-full z-10 mt-2 flex flex-col gap-1.5 rounded-lg border bg-card p-3 text-sm shadow-lg transition',
          open ? 'visible opacity-100' : 'invisible opacity-0 group-hover:visible group-hover:opacity-100',
        )}
      >
        {schedule.length === 0 ? (
          <p className="text-muted-foreground">{emptyLabel}</p>
        ) : (
          days
            .filter((weekday) => byDay.has(weekday))
            .map((weekday) => (
              <div key={weekday} className="flex items-start justify-between gap-3">
                <span className="font-medium">{dayName(weekday, locale, 'long')}</span>
                <span className="flex flex-col items-end tabular-nums text-muted-foreground">
                  {(byDay.get(weekday) ?? []).map((w) => (
                    <span key={`${w.startMinute}-${w.endMinute}`}>
                      {clockTime(w.startMinute, locale)} – {clockTime(w.endMinute, locale)}
                    </span>
                  ))}
                </span>
              </div>
            ))
        )}
      </div>
    </div>
  );
}

/** Prices as one ticket: the visit price in a strong teal block, the consultation price in a soft block beside it. */
export function PriceTicket({
  visitLabel,
  visit,
  consultationLabel,
  consultation,
  className,
}: {
  visitLabel: string;
  visit: number;
  consultationLabel: string;
  consultation: number | null;
  className?: string;
}) {
  return (
    <div className={cn('flex overflow-hidden rounded-xl text-center shadow-sm', className)}>
      <div className="flex flex-1 flex-col gap-0.5 bg-gradient-to-br from-primary to-navy px-3 py-2.5 text-primary-foreground">
        <span className="text-xs opacity-85">{visitLabel}</span>
        <span className="text-xl font-bold tabular-nums">{visit}</span>
      </div>
      {consultation !== null && (
        <div className="flex flex-1 flex-col gap-0.5 border-s-2 border-dashed border-primary/40 bg-accent px-3 py-2.5 text-accent-foreground">
          <span className="text-xs">{consultationLabel}</span>
          <span className="text-xl font-bold tabular-nums">{consultation}</span>
        </div>
      )}
    </div>
  );
}
