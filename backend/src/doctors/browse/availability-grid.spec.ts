import { fullDayGridForDay, slotGridForDay, slotsForDay } from './availability.rules';
import { zonedTimeToUtc } from '../timezone';

const TZ = 'Africa/Cairo';
const DATE = '2026-12-10'; // a Thursday
const base = {
  date: DATE,
  timeZone: TZ,
  windows: [{ weekday: 4, startMinute: 540, endMinute: 600 }], // 09:00 to 10:00
  slotMinutes: 30,
  timeOff: [],
  now: new Date('2026-12-01T00:00:00Z'),
};

describe('slotGridForDay', () => {
  it('lists every working slot and marks the booked one as not free', () => {
    const booked = { startsAt: zonedTimeToUtc(DATE, 540, TZ), endsAt: zonedTimeToUtc(DATE, 570, TZ) };
    const grid = slotGridForDay({ ...base, busy: [booked] });

    expect(grid).toHaveLength(2);
    expect(grid[0].free).toBe(false); // 09:00, booked
    expect(grid[1].free).toBe(true); // 09:30, free
  });

  it('marks slots inside time off as not free', () => {
    const off = { startsAt: zonedTimeToUtc(DATE, 570, TZ), endsAt: zonedTimeToUtc(DATE, 600, TZ) };
    const grid = slotGridForDay({ ...base, busy: [], timeOff: [off] });
    expect(grid.map((s) => s.free)).toEqual([true, false]);
  });

  it('marks slots that have already started as not free', () => {
    const grid = slotGridForDay({ ...base, busy: [], now: zonedTimeToUtc(DATE, 545, TZ) });
    expect(grid.map((s) => s.free)).toEqual([false, true]);
  });

  it('keeps slotsForDay to the free slots only', () => {
    const booked = { startsAt: zonedTimeToUtc(DATE, 540, TZ), endsAt: zonedTimeToUtc(DATE, 570, TZ) };
    const free = slotsForDay({ ...base, busy: [booked] });
    expect(free).toHaveLength(1);
    expect(free[0].startsAt).toEqual(zonedTimeToUtc(DATE, 570, TZ));
  });
});

describe('fullDayGridForDay', () => {
  it('lists the whole day, with only the working times marked as working and free', () => {
    const grid = fullDayGridForDay({ ...base, busy: [] });
    // 48 half-hour steps in the day; the two working slots are the 09:00 and 09:30 starts.
    expect(grid).toHaveLength(48);
    const working = grid.filter((s) => s.working);
    expect(working).toHaveLength(2);
    expect(working.every((s) => s.free)).toBe(true);
    expect(grid.filter((s) => !s.working).every((s) => !s.free)).toBe(true);
  });

  it('keeps the list in time order and does not repeat a working time', () => {
    const grid = fullDayGridForDay({ ...base, busy: [] });
    const starts = grid.map((s) => s.startsAt.getTime());
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    expect(new Set(starts).size).toBe(starts.length);
  });

  it('keeps booked working times in the list but not free', () => {
    const booked = { startsAt: zonedTimeToUtc(DATE, 540, TZ), endsAt: zonedTimeToUtc(DATE, 570, TZ) };
    const grid = fullDayGridForDay({ ...base, busy: [booked] });
    const nine = grid.find((s) => s.startsAt.getTime() === booked.startsAt.getTime());
    expect(nine?.working).toBe(true);
    expect(nine?.free).toBe(false);
  });
});
