import { checkOfferBookingInput, isOfferBookable, normalizePhone } from './offer-booking.rules';

const NOW = new Date('2026-12-24T12:00:00.000Z');
const hours = (h: number) => new Date(NOW.getTime() + h * 3_600_000);
const general = {
  targetType: 'general',
  removedAt: null,
  startsAt: hours(-1),
  endsAt: hours(5),
  offerType: { bookNow: true },
};

describe('checkOfferBookingInput', () => {
  it('keeps a name and a phone, and cleans the phone spacing', () => {
    expect(checkOfferBookingInput({ fullName: ' Ali Hassan ', phone: '+20 100 123 4567' })).toEqual({
      ok: true,
      value: { fullName: 'Ali Hassan', phone: '+201001234567' },
    });
  });

  it('refuses a short name, a long name, and a phone that is not a number', () => {
    expect(checkOfferBookingInput({ fullName: 'A', phone: '01001234567' }).ok).toBe(false);
    expect(checkOfferBookingInput({ fullName: 'a'.repeat(81), phone: '01001234567' }).ok).toBe(false);
    expect(checkOfferBookingInput({ fullName: 'Ali', phone: '01x' }).ok).toBe(false);
    expect(checkOfferBookingInput({ fullName: 'Ali', phone: undefined }).ok).toBe(false);
  });
});

describe('normalizePhone', () => {
  it('removes spaces, dashes and brackets only', () => {
    expect(normalizePhone('(010) 0123-4567')).toBe('01001234567');
  });
});

describe('isOfferBookable', () => {
  it('accepts a running general offer with Book now on', () => {
    expect(isOfferBookable(general, NOW)).toBe(true);
  });

  it('refuses a general offer with Book now off, a removed one, or one that is not running', () => {
    expect(isOfferBookable({ ...general, offerType: { bookNow: false } }, NOW)).toBe(false);
    expect(isOfferBookable({ ...general, removedAt: hours(-1) }, NOW)).toBe(false);
    expect(isOfferBookable({ ...general, startsAt: hours(1) }, NOW)).toBe(false);
    expect(isOfferBookable({ ...general, endsAt: hours(0) }, NOW)).toBe(false);
  });

  it('refuses a doctor visit or lab offer, which are not booked this way', () => {
    expect(isOfferBookable({ ...general, targetType: 'appointment' }, NOW)).toBe(false);
    expect(isOfferBookable({ ...general, targetType: 'lab_test' }, NOW)).toBe(false);
  });
});
