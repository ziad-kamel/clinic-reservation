import { BadRequestException } from '@nestjs/common';
import { isValidDateString, nextDateString, zonedTimeToUtc } from '../doctors/timezone';

/**
 * Turns a clinic-local date range into the UTC instants the reports query (card 7.1, D-195).
 * from and to are both inclusive YYYY-MM-DD dates in the clinic's timezone. endsBefore is exclusive.
 */
export interface ReportWindow {
  from: string;
  to: string;
  startsAt: Date;
  endsBefore: Date;
  days: number;
}

/** A range longer than this is refused, so one request cannot read a whole year of visits. */
export const MAX_REPORT_DAYS = 366;

export function rangeWindow(from: string, to: string, timeZone: string): ReportWindow {
  if (!isValidDateString(from) || !isValidDateString(to)) {
    throw new BadRequestException('Dates must be real days in the form YYYY-MM-DD.');
  }
  if (from > to) {
    throw new BadRequestException('The start date must be on or before the end date.');
  }
  const days = daysBetween(from, to) + 1;
  if (days > MAX_REPORT_DAYS) {
    throw new BadRequestException(`A report can cover at most ${MAX_REPORT_DAYS} days.`);
  }
  return {
    from,
    to,
    startsAt: zonedTimeToUtc(from, 0, timeZone),
    endsBefore: zonedTimeToUtc(nextDateString(to), 0, timeZone),
    days,
  };
}

/** Whole days from one YYYY-MM-DD date to another (0 when they are the same day). */
export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(...splitDate(from));
  const b = Date.UTC(...splitDate(to));
  return Math.round((b - a) / 86_400_000);
}

function splitDate(value: string): [number, number, number] {
  const [year, month, day] = value.split('-').map(Number);
  return [year, month - 1, day];
}

/** Today's date in the clinic's timezone, as YYYY-MM-DD. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone });
}
