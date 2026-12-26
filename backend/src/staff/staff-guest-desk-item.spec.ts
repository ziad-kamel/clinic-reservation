import { toGuestDeskItem } from './staff-appointments.service';

const NOW = new Date('2026-12-26T08:00:00.000Z');

const base = {
  id: 'b1',
  fullName: 'Ali Hassan',
  phone: '01001234567',
  doctorId: 'd1',
  windowStartsAt: new Date('2026-12-27T09:00:00.000Z'),
  windowEndsAt: new Date('2026-12-27T10:00:00.000Z'),
  confirmedAt: null,
  priceSnapshot: { toString: () => '180' },
  offer: { discountPercent: { toString: () => '10' }, discountAmount: null },
  doctor: { price: { toString: () => '200' }, user: { fullName: 'Dr Sara' } },
};

describe('toGuestDeskItem (D-355)', () => {
  it('shows an unconfirmed guest request as pending, with the desk confirm action and the offer breakdown', () => {
    const item = toGuestDeskItem(base, NOW);
    expect(item).toEqual(
      expect.objectContaining({
        id: 'b1',
        source: 'guest_offer',
        status: 'pending',
        guestConfirmed: false,
        finalPrice: 180,
        doctor: { id: 'd1', name: 'Dr Sara' },
        patient: { id: null, name: 'Ali Hassan', phone: '01001234567' },
        actions: expect.objectContaining({ confirm: true, cancel: false, noShow: false, pay: false, changeTime: false }),
      }),
    );
    expect(item.breakdown.finalPrice).toBe(180);
  });

  it('shows a confirmed guest request as confirmed, with no confirm action', () => {
    const item = toGuestDeskItem({ ...base, confirmedAt: NOW }, NOW);
    expect(item.status).toBe('confirmed');
    expect(item.guestConfirmed).toBe(true);
    expect(item.actions.confirm).toBe(false);
  });
});
