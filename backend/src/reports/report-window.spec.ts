import { BadRequestException } from '@nestjs/common';
import { dateInZone, datesBetween, MAX_REPORT_DAYS, rangeWindow } from './report-window';

describe('rangeWindow', () => {
  it('covers whole clinic-local days (Cairo is UTC+2 in winter)', () => {
    const window = rangeWindow('2026-12-01', '2026-12-01', 'Africa/Cairo');
    expect(window.startsAt.toISOString()).toBe('2026-11-30T22:00:00.000Z');
    expect(window.endsBefore.toISOString()).toBe('2026-12-01T22:00:00.000Z');
    expect(window.days).toBe(1);
  });

  it('spans from the first day through the last day inclusive', () => {
    const window = rangeWindow('2026-12-01', '2026-12-03', 'Africa/Cairo');
    expect(window.startsAt.toISOString()).toBe('2026-11-30T22:00:00.000Z');
    expect(window.endsBefore.toISOString()).toBe('2026-12-03T22:00:00.000Z');
    expect(window.days).toBe(3);
  });

  it('refuses a start after the end', () => {
    expect(() => rangeWindow('2026-12-05', '2026-12-01', 'Africa/Cairo')).toThrow(
      BadRequestException,
    );
  });

  it('refuses impossible dates', () => {
    expect(() => rangeWindow('2026-02-30', '2026-03-01', 'Africa/Cairo')).toThrow(
      BadRequestException,
    );
  });

  it('refuses a range longer than the limit', () => {
    expect(() => rangeWindow('2026-01-01', '2027-01-02', 'Africa/Cairo')).toThrow(
      `A report can cover at most ${MAX_REPORT_DAYS} days.`,
    );
  });

  it('accepts exactly the limit', () => {
    expect(rangeWindow('2026-01-01', '2026-12-31', 'Africa/Cairo').days).toBe(365);
    expect(rangeWindow('2026-01-01', '2027-01-01', 'Africa/Cairo').days).toBe(MAX_REPORT_DAYS);
  });
});

describe('dateInZone and datesBetween', () => {
  it('reads the clinic-local date, which can be the next day in UTC', () => {
    const late = new Date('2026-12-01T22:30:00.000Z');
    expect(dateInZone(late, 'Africa/Cairo')).toBe('2026-12-02');
    expect(dateInZone(late, 'UTC')).toBe('2026-12-01');
  });

  it('lists each day across a month boundary', () => {
    expect(datesBetween('2026-11-30', '2026-12-02')).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
  });
});
