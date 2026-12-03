import { changeFor, paymentBlock } from './payment.rules';

const NOW = new Date('2026-12-10T08:00:00Z');
const LATER = new Date('2026-12-10T10:00:00Z');
const EARLIER = new Date('2026-12-10T06:00:00Z');

describe('paymentBlock', () => {
  it('allows a payment for a pending or confirmed visit that has not started', () => {
    expect(paymentBlock('pending', LATER, NOW, false, true)).toBeNull();
    expect(paymentBlock('confirmed', LATER, NOW, false, true)).toBeNull();
  });

  it('refuses a visit that is cancelled, missed or finished', () => {
    expect(paymentBlock('cancelled', LATER, NOW, false, true)).not.toBeNull();
    expect(paymentBlock('no_show', LATER, NOW, false, true)).not.toBeNull();
    expect(paymentBlock('completed', LATER, NOW, false, true)).not.toBeNull();
  });

  it('refuses a visit that has already been paid', () => {
    expect(paymentBlock('confirmed', LATER, NOW, true, true)).toBe('This visit is already paid.');
  });

  it('takes payment after the start time for a confirmed visit on the same clinic day (D-226)', () => {
    expect(paymentBlock('confirmed', EARLIER, NOW, false, true)).toBeNull();
  });

  it('refuses after the start time for a pending visit, which the desk must confirm first', () => {
    expect(paymentBlock('pending', EARLIER, NOW, false, true)).not.toBeNull();
  });

  it('refuses after the start time on another clinic day', () => {
    expect(paymentBlock('confirmed', EARLIER, NOW, false, false)).not.toBeNull();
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
