import { BadRequestException } from '@nestjs/common';
import { isValidDateString, nextDateString, zonedTimeToUtc } from './timezone';

export type TimeOffInput = {
  date: string;
  allDay: boolean;
  startMinute?: number | null;
  endMinute?: number | null;
};

/**
 * Turns a time-off request into a UTC range, using the clinic's timezone (D-149).
 * All day: local midnight to the next local midnight. Otherwise: startMinute to endMinute on that date, and the end must be after the start.
 */
export function resolveTimeOff(input: TimeOffInput, timeZone: string): { startsAt: Date; endsAt: Date } {
  if (!isValidDateString(input.date)) {
    throw new BadRequestException('Date must be a real calendar date (YYYY-MM-DD).');
  }
  const hasStart = input.startMinute !== undefined && input.startMinute !== null;
  const hasEnd = input.endMinute !== undefined && input.endMinute !== null;

  if (input.allDay) {
    if (hasStart || hasEnd) {
      throw new BadRequestException('An all-day absence must not include start or end minutes.');
    }
    return {
      startsAt: zonedTimeToUtc(input.date, 0, timeZone),
      endsAt: zonedTimeToUtc(nextDateString(input.date), 0, timeZone),
    };
  }

  if (!hasStart || !hasEnd) {
    throw new BadRequestException('A partial-day absence needs both start and end minutes.');
  }
  const startsAt = zonedTimeToUtc(input.date, input.startMinute as number, timeZone);
  const endsAt = zonedTimeToUtc(input.date, input.endMinute as number, timeZone);
  if (endsAt.getTime() <= startsAt.getTime()) {
    throw new BadRequestException('The end time must be after the start time.');
  }
  return { startsAt, endsAt };
}
