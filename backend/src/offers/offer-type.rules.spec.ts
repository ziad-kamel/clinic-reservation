import { checkOfferTypeInput, offerBookNow, offerTargetFor } from './offer-type.rules';

const SPECIALTY = '6f1f4c1e-2b7a-4c55-9d1e-3a8b7c6d5e4f';
const names = { nameAr: 'كشف', nameEn: 'Checkup' };

describe('checkOfferTypeInput', () => {
  it('needs both names', () => {
    expect(checkOfferTypeInput({ nameAr: 'كشف', nameEn: '' }).ok).toBe(false);
    expect(checkOfferTypeInput({ nameAr: '', nameEn: 'Checkup' }).ok).toBe(false);
  });

  it('turns Book now on by default for a doctor visit type and off for a general type', () => {
    expect(checkOfferTypeInput({ ...names, specialtyId: SPECIALTY })).toMatchObject({ ok: true, value: { bookNow: true } });
    expect(checkOfferTypeInput({ ...names, specialtyId: null })).toMatchObject({ ok: true, value: { bookNow: false } });
    expect(checkOfferTypeInput({ ...names, specialtyId: null, bookNow: true })).toMatchObject({ ok: true, value: { bookNow: true } });
  });

  it('keeps one specialization, or none for a general type', () => {
    const doctor = checkOfferTypeInput({ ...names, specialtyId: SPECIALTY, bookNow: true });
    expect(doctor).toEqual({ ok: true, value: { nameAr: 'كشف', nameEn: 'Checkup', specialtyId: SPECIALTY, bookNow: true, discountMode: 'percent' } });
    const general = checkOfferTypeInput({ nameAr: ' أشعة ', nameEn: ' Radiology ', specialtyId: '', bookNow: false });
    expect(general).toEqual({ ok: true, value: { nameAr: 'أشعة', nameEn: 'Radiology', specialtyId: null, bookNow: false, discountMode: 'percent' } });
  });

  it('refuses a specialty that is not an id, and long names', () => {
    expect(checkOfferTypeInput({ ...names, specialtyId: 'nope' }).ok).toBe(false);
    expect(checkOfferTypeInput({ nameAr: 'a'.repeat(81), nameEn: 'x' }).ok).toBe(false);
  });
});

describe('offerTargetFor', () => {
  it('is a doctor visit with a specialization, and general without one', () => {
    expect(offerTargetFor(SPECIALTY)).toBe('appointment');
    expect(offerTargetFor(null)).toBe('general');
  });
});

describe('offerBookNow', () => {
  it('is never on for lab or medicine offers', () => {
    expect(offerBookNow('lab_test', { bookNow: true })).toBe(false);
    expect(offerBookNow('medicine', { bookNow: true })).toBe(false);
  });

  it('follows the toggle of a doctor visit or general type', () => {
    expect(offerBookNow('appointment', { bookNow: true })).toBe(true);
    expect(offerBookNow('appointment', { bookNow: false })).toBe(false);
    expect(offerBookNow('general', { bookNow: true })).toBe(true);
    expect(offerBookNow('general', { bookNow: false })).toBe(false);
  });

  it('keeps doctor visit offers without a type bookable, as before', () => {
    expect(offerBookNow('appointment', null)).toBe(true);
  });
});
