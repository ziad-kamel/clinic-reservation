import { bookableSlotAt, daysInMonth, slotsForDay, weekdayOf, windowsForDay, type DayInput } from './availability.rules';

const CAIRO = 'Africa/Cairo';
const DATE = '2026-12-10'; // a clinic-local day; December is UTC+2 in Cairo
const WD = weekdayOf(DATE);
const EARLY = new Date('2026-12-01T00:00:00Z'); // before the day, so no slot is in the past

function day(overrides: Partial<DayInput> = {}): DayInput {
  return {
    date: DATE,
    timeZone: CAIRO,
    windows: [{ weekday: WD, startMinute: 540, endMinute: 660 }], // 09:00 to 11:00 local
    slotMinutes: 30,
    timeOff: [],
    busy: [],
    now: EARLY,
    ...overrides,
  };
}

const iso = (slots: { startsAt: Date }[]) => slots.map((s) => s.startsAt.toISOString());

describe('slot calculation (card 2.3, D-155)', () => {
  it('splits a 09:00 to 11:00 window into 30-minute slots, in Cairo time', () => {
    const slots = slotsForDay(day());
    expect(iso(slots)).toEqual([
      '2026-12-10T07:00:00.000Z',
      '2026-12-10T07:30:00.000Z',
      '2026-12-10T08:00:00.000Z',
      '2026-12-10T08:30:00.000Z',
    ]);
  });

  it('a slot that does not fit before the window ends is not offered', () => {
    // 09:00 to 09:50 with 30-minute slots: only 09:00 fits.
    const slots = slotsForDay(day({ windows: [{ weekday: WD, startMinute: 540, endMinute: 590 }] }));
    expect(slots).toHaveLength(1);
  });

  it('time off that overlaps a slot removes it, and leaves the others', () => {
    // 10:00 to 10:30 local is 08:00 to 08:30 UTC.
    const timeOff = [{ startsAt: new Date('2026-12-10T08:00:00Z'), endsAt: new Date('2026-12-10T08:30:00Z') }];
    expect(iso(slotsForDay(day({ timeOff })))).toEqual([
      '2026-12-10T07:00:00.000Z',
      '2026-12-10T07:30:00.000Z',
      '2026-12-10T08:30:00.000Z',
    ]);
  });

  it('a whole-day absence removes every slot', () => {
    const timeOff = [{ startsAt: new Date('2026-12-09T22:00:00Z'), endsAt: new Date('2026-12-10T22:00:00Z') }];
    expect(slotsForDay(day({ timeOff }))).toEqual([]);
  });

  it('slots that have already started are removed', () => {
    // At 07:45 UTC (09:45 local), the 07:00 and 07:30 slots are past.
    const slots = slotsForDay(day({ now: new Date('2026-12-10T07:45:00Z') }));
    expect(iso(slots)).toEqual(['2026-12-10T08:00:00.000Z', '2026-12-10T08:30:00.000Z']);
  });

  it('existing bookings remove their slots (card 2.4 fills these)', () => {
    const busy = [{ startsAt: new Date('2026-12-10T07:00:00Z'), endsAt: new Date('2026-12-10T07:30:00Z') }];
    expect(slotsForDay(day({ busy }))).toHaveLength(3);
  });

  it('no slot length means no bookable slots (price and slot length not set yet, D-146)', () => {
    expect(slotsForDay(day({ slotMinutes: null }))).toEqual([]);
  });

  it('windows on other weekdays are ignored', () => {
    const other = (WD + 1) % 7;
    expect(slotsForDay(day({ windows: [{ weekday: other, startMinute: 540, endMinute: 660 }] }))).toEqual([]);
  });

  it('a window that runs to midnight ends at the next local midnight', () => {
    const slots = slotsForDay(day({ windows: [{ weekday: WD, startMinute: 1380, endMinute: 1440 }], slotMinutes: 60 }));
    expect(slots).toHaveLength(1);
    expect(slots[0].endsAt.toISOString()).toBe('2026-12-10T22:00:00.000Z');
  });
});

describe('calendar helpers', () => {
  it('lists every day of a month, including leap years', () => {
    expect(daysInMonth('2026-02')).toHaveLength(28);
    expect(daysInMonth('2028-02')).toHaveLength(29);
    expect(daysInMonth('2026-12')[30]).toBe('2026-12-31');
  });

  it('works out the weekday of a clinic-local date', () => {
    expect(weekdayOf('2026-11-29')).toBe(0); // a Sunday
  });
});

describe('working windows and the window a booking takes (D-326)', () => {
  const at = (hhmm: string) => `2026-12-10T${hhmm}:00.000Z`; // Cairo is UTC+2 on this date
  const WIN_09_11 = [{ weekday: WD, startMinute: 540, endMinute: 660 }];

  it('lists one window per working window, not one entry per slot', () => {
    const windows = windowsForDay(day());
    expect(windows).toHaveLength(1);
    expect(windows[0].startsAt.toISOString()).toBe(at('07:00'));
    expect(windows[0].endsAt.toISOString()).toBe(at('09:00'));
    expect(windows[0].free).toBe(true);
  });

  it('a window stays free while one of its slots is free, and is not free when all are taken', () => {
    const oneBooked = [{ startsAt: new Date(at('07:00')), endsAt: new Date(at('07:30')) }];
    expect(windowsForDay(day({ busy: oneBooked }))[0].free).toBe(true);
    const allBooked = [{ startsAt: new Date(at('07:00')), endsAt: new Date(at('09:00')) }];
    expect(windowsForDay(day({ busy: allBooked }))[0].free).toBe(false);
  });

  it('a window too short for one slot is not listed', () => {
    expect(windowsForDay(day({ windows: [{ weekday: WD, startMinute: 540, endMinute: 550 }] }))).toEqual([]);
  });

  it('books the window start as the first slot when it is free', () => {
    const found = bookableSlotAt(day(), new Date(at('07:00')));
    expect(found?.slot.startsAt.toISOString()).toBe(at('07:00'));
    expect(found?.window.endsAt.toISOString()).toBe(at('09:00'));
  });

  it('takes the next free slot in the window when the first one is booked', () => {
    const busy = [{ startsAt: new Date(at('07:00')), endsAt: new Date(at('07:30')) }];
    const found = bookableSlotAt(day({ busy }), new Date(at('07:00')));
    expect(found?.slot.startsAt.toISOString()).toBe(at('07:30'));
  });

  it('a time inside a window that is not a slot start is not bookable', () => {
    expect(bookableSlotAt(day(), new Date(at('07:15')))).toBeNull();
  });

  it('a window that is fully booked is not bookable', () => {
    const busy = [{ startsAt: new Date(at('07:00')), endsAt: new Date(at('09:00')) }];
    expect(bookableSlotAt(day({ busy }), new Date(at('07:00')))).toBeNull();
  });

  it('the window start that has passed is not bookable as itself, the later free slot is taken', () => {
    const found = bookableSlotAt(day({ now: new Date(at('07:45')) }), new Date(at('07:00')));
    expect(found?.slot.startsAt.toISOString()).toBe(at('08:00'));
  });

  it('a second working window on the same day is listed separately', () => {
    const windows = windowsForDay(day({ windows: [...WIN_09_11, { weekday: WD, startMinute: 1140, endMinute: 1200 }] }));
    expect(windows.map((w) => w.startsAt.toISOString())).toEqual([at('07:00'), at('17:00')]);
  });
});
