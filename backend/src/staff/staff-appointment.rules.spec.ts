import { staffActionBlock, targetStatusOf } from './staff-appointment.rules';

const VISIT = new Date('2026-12-10T07:00:00Z');
const at = (hours: number) => new Date(VISIT.getTime() + hours * 3600_000);

describe('staff confirm (card 3.1, FR-S2)', () => {
  it('confirms a pending visit that has not started', () => {
    expect(staffActionBlock('confirm', 'pending', VISIT, at(-25))).toBeNull();
  });

  it('refuses to confirm once the visit has started', () => {
    expect(staffActionBlock('confirm', 'pending', VISIT, at(0))).toMatch(/already started/);
    expect(staffActionBlock('confirm', 'pending', VISIT, at(1))).toMatch(/already started/);
  });

  it('confirms a pending visit after it starts only on its own clinic day (D-227)', () => {
    expect(staffActionBlock('confirm', 'pending', VISIT, at(1), true)).toBeNull();
    expect(staffActionBlock('confirm', 'pending', VISIT, at(1), false)).toMatch(/already started/);
  });

  it('refuses to confirm a visit that is not pending', () => {
    expect(staffActionBlock('confirm', 'confirmed', VISIT, at(-5))).not.toBeNull();
    expect(staffActionBlock('confirm', 'cancelled', VISIT, at(-5))).not.toBeNull();
  });
});

describe('staff cancel (card 3.1)', () => {
  it('cancels a pending or confirmed visit at any time before it is finished', () => {
    expect(staffActionBlock('cancel', 'pending', VISIT, at(-1))).toBeNull();
    expect(staffActionBlock('cancel', 'confirmed', VISIT, at(-1))).toBeNull();
    expect(staffActionBlock('cancel', 'confirmed', VISIT, at(0.5))).toBeNull();
  });

  it('is not limited by the 2-hour patient rule', () => {
    expect(staffActionBlock('cancel', 'confirmed', VISIT, at(-0.5))).toBeNull();
  });

  it('refuses to cancel a completed, cancelled or missed visit', () => {
    expect(staffActionBlock('cancel', 'completed', VISIT, at(3))).not.toBeNull();
    expect(staffActionBlock('cancel', 'cancelled', VISIT, at(3))).not.toBeNull();
    expect(staffActionBlock('cancel', 'no_show', VISIT, at(3))).not.toBeNull();
  });
});

describe('staff no-show (card 3.1, FR-S4)', () => {
  it('marks a confirmed visit as no-show once it has started', () => {
    expect(staffActionBlock('no-show', 'confirmed', VISIT, at(0))).toBeNull();
    expect(staffActionBlock('no-show', 'confirmed', VISIT, at(2))).toBeNull();
  });

  it('refuses a no-show before the visit time', () => {
    expect(staffActionBlock('no-show', 'confirmed', VISIT, at(-0.01))).toMatch(
      /after the visit time/,
    );
  });

  it('refuses a no-show for a visit that was never confirmed', () => {
    expect(staffActionBlock('no-show', 'pending', VISIT, at(2))).not.toBeNull();
  });
});

describe('target statuses', () => {
  it('maps each staff action to its status', () => {
    expect(targetStatusOf('confirm')).toBe('confirmed');
    expect(targetStatusOf('cancel')).toBe('cancelled');
    expect(targetStatusOf('no-show')).toBe('no_show');
  });
});
