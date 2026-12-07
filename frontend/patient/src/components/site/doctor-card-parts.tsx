import { cn } from '@/lib/utils';

export type ScheduleWindow = { weekday: number; startMinute: number; endMinute: number };

// Weekday name for 0 = Sunday ... 6 = Saturday. 2024-01-07 was a Sunday.
function dayName(weekday: number, locale: string) {
  return new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(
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

/** The days a doctor works, each with its time ranges beside it (clinic time). */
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
  if (schedule.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;
  }
  const byDay = new Map<number, ScheduleWindow[]>();
  for (const w of schedule) byDay.set(w.weekday, [...(byDay.get(w.weekday) ?? []), w]);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <ul className="flex flex-col gap-1.5">
        {[...byDay.entries()]
          .sort(([a], [b]) => a - b)
          .map(([weekday, windows]) => (
            <li
              key={weekday}
              className="flex items-start justify-between gap-3 rounded-md border-s-2 border-primary bg-muted/60 px-3 py-1.5 text-sm"
            >
              <span className="font-medium">{dayName(weekday, locale)}</span>
              <span className="flex flex-col items-end tabular-nums text-muted-foreground">
                {windows.map((w) => (
                  <span key={`${w.startMinute}-${w.endMinute}`}>
                    {clockTime(w.startMinute, locale)} – {clockTime(w.endMinute, locale)}
                  </span>
                ))}
              </span>
            </li>
          ))}
      </ul>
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
