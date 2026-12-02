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
  return slotGridForDay(input)
    .filter((s) => s.free)
    .map(({ startsAt, endsAt }) => ({ startsAt, endsAt }));
}

/**
 * A slot of the day, and whether it can be booked. Booked, blocked and past slots are listed with free = false.
 * working = false marks a time outside the doctor's working hours (listed only by fullDayGridForDay, never free).
 */
export interface GridSlot extends Slot {
  free: boolean;
  working: boolean;
}

/**
 * Every slot inside the doctor's working hours for one day, marked free or not (card 10.7 follow-up).
 * A slot is not free if it has started, overlaps time off, or overlaps an existing booking.
 */
export function slotGridForDay(input: DayInput): GridSlot[] {
  if (!input.slotMinutes) {
    return [];
  }
  const weekday = weekdayOf(input.date);
  const dayWindows = input.windows
    .filter((w) => w.weekday === weekday)
    .sort((a, b) => a.startMinute - b.startMinute);

  const slots: GridSlot[] = [];
  for (const w of dayWindows) {
    for (let start = w.startMinute; start + input.slotMinutes <= w.endMinute; start += input.slotMinutes) {
      const startsAt = zonedTimeToUtc(input.date, start, input.timeZone);
      const endsAt = zonedTimeToUtc(input.date, start + input.slotMinutes, input.timeZone);
      const blocked = overlaps(startsAt, endsAt, input.timeOff) || overlaps(startsAt, endsAt, input.busy);
      slots.push({ startsAt, endsAt, free: startsAt > input.now && !blocked, working: true });
    }
  }
  return slots;
}

/**
 * The whole clinic day in slot steps, so the booking screens can show times outside the doctor's hours dimmed.
 * Working times come from slotGridForDay. Every other time of the day is listed with working = false and free = false.
 */
export function fullDayGridForDay(input: DayInput): GridSlot[] {
  const working = slotGridForDay(input);
  if (!input.slotMinutes) {
    return working;
  }
  const step = input.slotMinutes;
  const off: GridSlot[] = [];
  for (let start = 0; start + step <= 24 * 60; start += step) {
    const startsAt = zonedTimeToUtc(input.date, start, input.timeZone);
    const endsAt = zonedTimeToUtc(input.date, start + step, input.timeZone);
    if (working.some((w) => startsAt < w.endsAt && w.startsAt < endsAt)) {
      continue;
    }
    off.push({ startsAt, endsAt, free: false, working: false });
  }
  return [...working, ...off].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}
