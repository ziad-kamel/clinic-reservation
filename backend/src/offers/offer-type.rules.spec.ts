import { checkOfferTypeInput, offerBookNow, offerTypeMatches } from './offer-type.rules';

const SPECIALTY = '6f1f4c1e-2b7a-4c55-9d1e-3a8b7c6d5e4f';

describe('checkOfferTypeInput', () => {
  it('needs a specialty for a doctor visit type', () => {
    expect(checkOfferTypeInput({ kind: 'appointment', specialtyId: null }).ok).toBe(false);
    expect(checkOfferTypeInput({ kind: 'appointment', specialtyId: 'not-a-uuid' }).ok).toBe(false);
  });

  it('keeps the toggle on a doctor visit type', () => {
    const on = checkOfferTypeInput({ kind: 'appointment', specialtyId: SPECIALTY, bookNow: true });
    const off = checkOfferTypeInput({ kind: 'appointment', specialtyId: SPECIALTY, bookNow: false });
    expect(on).toEqual({ ok: true, value: { kind: 'appointment', specialtyId: SPECIALTY, nameAr: null, nameEn: null, bookNow: true } });
    expect(off.ok && off.value.bookNow).toBe(false);
  });

  it('needs both names for a medicine type and keeps its toggle', () => {
    expect(checkOfferTypeInput({ kind: 'medicine', nameAr: 'دواء', nameEn: '' }).ok).toBe(false);
    const ok = checkOfferTypeInput({ kind: 'medicine', nameAr: ' دواء ', nameEn: 'Medicine', bookNow: true });
    expect(ok).toEqual({
      ok: true,
      value: { kind: 'medicine', specialtyId: null, nameAr: 'دواء', nameEn: 'Medicine', bookNow: true },
    });
  });

  it('refuses an unknown kind and long names', () => {
    expect(checkOfferTypeInput({ kind: 'lab_test' }).ok).toBe(false);
    expect(checkOfferTypeInput({ kind: 'medicine', nameAr: 'a'.repeat(81), nameEn: 'x' }).ok).toBe(false);
  });
});

describe('offerBookNow', () => {
  it('is never on for lab or medicine offers, whatever the toggle says', () => {
    expect(offerBookNow('lab_test', { kind: 'appointment', bookNow: true })).toBe(false);
    expect(offerBookNow('medicine', { kind: 'medicine', bookNow: true })).toBe(false);
  });

  it('follows the toggle of the offer type', () => {
    expect(offerBookNow('appointment', { kind: 'appointment', bookNow: true })).toBe(true);
    expect(offerBookNow('appointment', { kind: 'appointment', bookNow: false })).toBe(false);
  });

  it('keeps doctor visit offers without a type bookable, as before', () => {
    expect(offerBookNow('appointment', null)).toBe(true);
  });
});

describe('offerTypeMatches', () => {
  it('needs the type kind to match what the offer is for', () => {
    expect(offerTypeMatches('appointment', { kind: 'appointment' })).toBe(true);
    expect(offerTypeMatches('appointment', { kind: 'medicine' })).toBe(false);
    expect(offerTypeMatches('lab_test', null)).toBe(true);
  });
});
