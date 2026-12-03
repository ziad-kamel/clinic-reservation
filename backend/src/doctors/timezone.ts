/**
 * Clinic-local wall-clock helpers, built on Intl so no date library is needed (D-147).
 * A "date" is a YYYY-MM-DD string in the clinic's timezone. A "minute" is minutes from that day's local midnight (0 to 1440).
 */

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** Offset of the timezone from UTC at a given instant, in minutes (Cairo in winter: +120). */
export function offsetMinutesAt(instantMs: number, timeZone: string): number {
  const aligned = Math.floor(instantMs / 1000) * 1000;
  const parts = formatterFor(timeZone).formatToParts(new Date(aligned));
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  const wallAsUtc = Date.UTC(
    read('year'),
    read('month') - 1,
    read('day'),
    read('hour'),
    read('minute'),
    read('second'),
  );
  return Math.round((wallAsUtc - aligned) / 60000);
}

export function isValidDateString(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/** The day after a YYYY-MM-DD date, as YYYY-MM-DD. */
export function nextDateString(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

/**
 * The instant at which the clinic's wall clock shows `date` plus `minuteOfDay` minutes.
 * minuteOfDay may be 1440, which means the next local midnight. Two passes handle DST transitions.
 */
export function zonedTimeToUtc(date: string, minuteOfDay: number, timeZone: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  const wallAsUtc = Date.UTC(year, month - 1, day, 0, minuteOfDay);
  const firstGuess = wallAsUtc - offsetMinutesAt(wallAsUtc, timeZone) * 60000;
  const secondGuess = wallAsUtc - offsetMinutesAt(firstGuess, timeZone) * 60000;
  return new Date(secondGuess);
}

/** Whether two instants fall on the same calendar day in the clinic's time zone (D-226, D-227). */
export function sameClinicDay(a: Date, b: Date, timeZone: string): boolean {
  const day = (instant: Date) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(instant);
  return day(a) === day(b);
}
