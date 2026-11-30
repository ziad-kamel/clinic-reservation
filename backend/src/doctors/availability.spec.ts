import { BadRequestException } from '@nestjs/common';
import { validate } from 'class-validator';
import { CreateTimeOffDto, ReplaceScheduleDto, ScheduleWindowDto } from './dto/doctor-availability.dto';
import { checkScheduleWindows } from './schedule.rules';
import { resolveTimeOff } from './time-off.rules';
import { isValidDateString, nextDateString, offsetMinutesAt, zonedTimeToUtc } from './timezone';

const CAIRO = 'Africa/Cairo';

describe('clinic timezone helpers', () => {
  it('knows Cairo is two hours ahead of UTC in winter', () => {
    expect(offsetMinutesAt(Date.UTC(2026, 11, 1, 12), CAIRO)).toBe(120);
  });

  it('turns local midnight into the previous evening in UTC', () => {
    expect(zonedTimeToUtc('2026-12-01', 0, CAIRO).toISOString()).toBe('2026-11-30T22:00:00.000Z');
  });

  it('treats minute 1440 as the next local midnight', () => {
    expect(zonedTimeToUtc('2026-12-01', 1440, CAIRO).toISOString()).toBe('2026-12-01T22:00:00.000Z');
  });

  it('converts a mid-morning wall time', () => {
    expect(zonedTimeToUtc('2026-12-10', 9 * 60 + 30, CAIRO).toISOString()).toBe('2026-12-10T07:30:00.000Z');
  });

  it('accepts real calendar dates only', () => {
    expect(isValidDateString('2026-12-10')).toBe(true);
    expect(isValidDateString('2026-02-29')).toBe(false);
    expect(isValidDateString('10/12/2026')).toBe(false);
  });

  it('moves to the next date across month end', () => {
    expect(nextDateString('2026-12-31')).toBe('2027-01-01');
  });
});

describe('weekly schedule rules', () => {
  const win = (weekday: number, startMinute: number, endMinute: number) => ({ weekday, startMinute, endMinute });

  it('accepts separate windows and touching windows on one day', () => {
    expect(checkScheduleWindows([win(1, 540, 720), win(1, 780, 1020), win(1, 720, 780)])).toBeNull();
  });

  it('refuses a window that ends before it starts or is empty', () => {
    expect(checkScheduleWindows([win(1, 600, 540)])).not.toBeNull();
    expect(checkScheduleWindows([win(1, 600, 600)])).not.toBeNull();
  });

  it('refuses overlapping windows on the same weekday', () => {
    expect(checkScheduleWindows([win(2, 540, 720), win(2, 700, 900)])).not.toBeNull();
  });

  it('allows the same hours on different weekdays', () => {
    expect(checkScheduleWindows([win(0, 540, 720), win(1, 540, 720)])).toBeNull();
  });
});

describe('time off rules', () => {
  it('an all-day absence runs from local midnight to the next local midnight', () => {
    const range = resolveTimeOff({ date: '2026-12-10', allDay: true }, CAIRO);
    expect(range.startsAt.toISOString()).toBe('2026-12-09T22:00:00.000Z');
    expect(range.endsAt.toISOString()).toBe('2026-12-10T22:00:00.000Z');
  });

  it('a partial day uses the given minutes in clinic time', () => {
    const range = resolveTimeOff({ date: '2026-12-10', allDay: false, startMinute: 600, endMinute: 780 }, CAIRO);
    expect(range.startsAt.toISOString()).toBe('2026-12-10T08:00:00.000Z');
    expect(range.endsAt.toISOString()).toBe('2026-12-10T11:00:00.000Z');
  });

  it('refuses an end that is not after the start', () => {
    expect(() => resolveTimeOff({ date: '2026-12-10', allDay: false, startMinute: 600, endMinute: 600 }, CAIRO)).toThrow(BadRequestException);
  });

  it('refuses a partial day without both minutes, and an all-day with minutes', () => {
    expect(() => resolveTimeOff({ date: '2026-12-10', allDay: false, startMinute: 600 }, CAIRO)).toThrow(BadRequestException);
    expect(() => resolveTimeOff({ date: '2026-12-10', allDay: true, startMinute: 600, endMinute: 700 }, CAIRO)).toThrow(BadRequestException);
  });

  it('refuses a date that is not real', () => {
    expect(() => resolveTimeOff({ date: '2026-02-30', allDay: true }, CAIRO)).toThrow(BadRequestException);
  });
});

describe('availability DTO validation', () => {
  const window = (weekday: number, startMinute: number, endMinute: number) =>
    Object.assign(new ScheduleWindowDto(), { weekday, startMinute, endMinute });

  it('accepts a schedule with valid windows, and an empty one', async () => {
    const ok = Object.assign(new ReplaceScheduleDto(), { windows: [window(0, 0, 60), window(6, 1000, 1440)] });
    expect(await validate(ok)).toHaveLength(0);
    expect(await validate(Object.assign(new ReplaceScheduleDto(), { windows: [] }))).toHaveLength(0);
  });

  it.each([
    [7, 0, 60],
    [-1, 0, 60],
    [1, -5, 60],
    [1, 0, 1441],
    [1, 0, 0],
  ])('refuses a window with weekday %p, start %p, end %p', async (weekday, startMinute, endMinute) => {
    const bad = Object.assign(new ReplaceScheduleDto(), { windows: [window(weekday, startMinute, endMinute)] });
    expect((await validate(bad)).length).toBeGreaterThan(0);
  });

  it('accepts a time-off request with a calendar date and refuses a malformed one', async () => {
    const ok = Object.assign(new CreateTimeOffDto(), { date: '2026-12-10', allDay: true });
    const bad = Object.assign(new CreateTimeOffDto(), { date: '10-12-2026', allDay: true });
    expect(await validate(ok)).toHaveLength(0);
    expect((await validate(bad)).length).toBeGreaterThan(0);
  });
});
