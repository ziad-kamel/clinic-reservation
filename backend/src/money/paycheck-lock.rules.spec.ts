import { paidPaycheckLock } from './paycheck-lock.rules';

describe('paid paycheck lock (card 14.7)', () => {
  it('locks a paid paycheck with the time and the staff member who paid it', () => {
    const now = new Date('2026-12-10T10:00:00.000Z');
    expect(paidPaycheckLock('user-1', now)).toEqual({
      isLocked: true,
      lockedAt: now,
      lockedByUserId: 'user-1',
    });
  });
});
