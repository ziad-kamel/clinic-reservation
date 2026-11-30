import { zonedTimeToUtc } from '../timezone';

export type Range = { startsAt: Date; endsAt: Date };
export type WeeklyWindow = { weekday: number; startMinute: number; endMinute: number };
export type Slot = { startsAt: Date; endsAt: Date };

export interface DayInput {
  date: string; // clinic-local YYYY-MM-DD
  timeZone: string;
  windows: WeeklyWindow[];
  slotMinutes: number | null;
  timeOff: Range[];
  /** Existing bookings. Card 2.4 fills this; card 2.3 passes none. */
  busy: Range[];
  now: Date;
}

/** Day of the week of a clinic-local date: 0 = Sunday ... 6 = Saturday (D-147). */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Every YYYY-MM-DD date in a YYYY-MM month. */
export function daysInMonth(month: string): string[] {
  const [y, m] = month.split('-').map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
}

function overlaps(startsAt: Date, endsAt: Date, ranges: Range[]): boolean {
  return ranges.some((r) => startsAt < r.endsAt && r.startsAt < endsAt);
}

/**
 * Bookable slots for one clinic-local day (FR-P10, D-155).
 * Slots start at each window's start and step by the doctor's slot length, and must fit inside the window.
 * A slot is dropped if it has already started, or overlaps time off or an existing booking.
 */
export function slotsForDay(input: DayInput): Slot[] {
  if (!input.slotMinutes) {
    return [];
  }
  const weekday = weekdayOf(input.date);
  const dayWindows = input.windows
    .filter((w) => w.weekday === weekday)
    .sort((a, b) => a.startMinute - b.startMinute);

  const slots: Slot[] = [];
  for (const w of dayWindows) {
    for (let start = w.startMinute; start + input.slotMinutes <= w.endMinute; start += input.slotMinutes) {
      const startsAt = zonedTimeToUtc(input.date, start, input.timeZone);
      const endsAt = zonedTimeToUtc(input.date, start + input.slotMinutes, input.timeZone);
      if (startsAt <= input.now) continue;
      if (overlaps(startsAt, endsAt, input.timeOff) || overlaps(startsAt, endsAt, input.busy)) continue;
      slots.push({ startsAt, endsAt });
    }
  }
  return slots;
}
