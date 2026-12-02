import { changeFor, paymentBlock } from './payment.rules';

const NOW = new Date('2026-12-10T08:00:00Z');
const LATER = new Date('2026-12-10T10:00:00Z');
const EARLIER = new Date('2026-12-10T06:00:00Z');

describe('paymentBlock', () => {
  it('allows a payment for a pending or confirmed visit that has not started', () => {
    expect(paymentBlock('pending', LATER, NOW, false)).toBeNull();
    expect(paymentBlock('confirmed', LATER, NOW, false)).toBeNull();
  });

  it('refuses a visit that is cancelled, missed or finished', () => {
    expect(paymentBlock('cancelled', LATER, NOW, false)).not.toBeNull();
    expect(paymentBlock('no_show', LATER, NOW, false)).not.toBeNull();
    expect(paymentBlock('completed', LATER, NOW, false)).not.toBeNull();
  });

  it('refuses a visit that has already been paid', () => {
    expect(paymentBlock('confirmed', LATER, NOW, true)).toBe('This visit is already paid.');
  });

  it('refuses once the visit has started', () => {
    expect(paymentBlock('confirmed', EARLIER, NOW, false)).toBe('Payment is recorded before the visit starts.');
  });
});

describe('changeFor', () => {
  it('gives the change when the patient pays more than the price', () => {
    expect(changeFor(360, 400)).toEqual({ covers: true, change: 40 });
  });

  it('is exact to the piastre', () => {
    expect(changeFor(99.99, 100)).toEqual({ covers: true, change: 0.01 });
  });

  it('does not cover the price when the payment is short', () => {
    expect(changeFor(360, 359.99).covers).toBe(false);
  });
});
