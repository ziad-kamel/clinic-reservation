import { addDays, payDayOf } from './paychecks.rules';

// A late visit rolls into a later day (card 14.7 follow-up, D-266).
describe('pay day of a completed visit (D-266)', () => {
  const at = (iso: string) => new Date(iso);
  const paidOn = (paid: Record<string, Date>) => (day: string) => paid[day];

  it('moves days across the month and year end', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('pays a visit on its own day when that day is not paid yet', () => {
    expect(payDayOf('2026-12-08', at('2026-12-08T10:00:00Z'), paidOn({}))).toBe('2026-12-08');
  });

  it('pays a visit completed before its day was paid on its own day', () => {
    const paid = paidOn({ '2026-12-08': at('2026-12-08T18:00:00Z') });
    expect(payDayOf('2026-12-08', at('2026-12-08T10:00:00Z'), paid)).toBe('2026-12-08');
  });

  it('rolls a visit completed after its day was paid to the next day', () => {
    const paid = paidOn({ '2026-12-08': at('2026-12-08T18:00:00Z') });
    expect(payDayOf('2026-12-08', at('2026-12-08T19:30:00Z'), paid)).toBe('2026-12-09');
  });

  it('keeps rolling while the next day was also paid before the visit completed', () => {
    const paid = paidOn({
      '2026-12-08': at('2026-12-08T18:00:00Z'),
      '2026-12-09': at('2026-12-09T18:00:00Z'),
    });
    expect(payDayOf('2026-12-08', at('2026-12-09T19:00:00Z'), paid)).toBe('2026-12-10');
  });

  it('keeps a visit with no completion time on its own day', () => {
    const paid = paidOn({ '2026-12-08': at('2026-12-08T18:00:00Z') });
    expect(payDayOf('2026-12-08', null, paid)).toBe('2026-12-08');
  });
});
