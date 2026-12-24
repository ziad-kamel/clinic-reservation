import { checkOfferSpecialties, checkOfferTypeInput, offerBookNow, offerTypeMatches } from './offer-type.rules';

const SPECIALTY = '6f1f4c1e-2b7a-4c55-9d1e-3a8b7c6d5e4f';
const SPECIALTY_2 = '7a2b5d2f-3c8b-4d66-8e2f-4b9c8d7e6f50';
const names = { nameAr: 'باقة', nameEn: 'Package' };

describe('checkOfferTypeInput', () => {
  it('needs both names for every type', () => {
    expect(checkOfferTypeInput({ kind: 'medicine', nameAr: 'دواء', nameEn: '' }).ok).toBe(false);
    expect(checkOfferTypeInput({ kind: 'appointment', nameAr: '', nameEn: 'Cardio', specialtyIds: [SPECIALTY] }).ok).toBe(false);
  });

  it('needs at least one specialty for a doctor visit type, and keeps the list', () => {
    expect(checkOfferTypeInput({ kind: 'appointment', ...names, specialtyIds: [] }).ok).toBe(false);
    expect(checkOfferTypeInput({ kind: 'appointment', ...names, specialtyIds: ['not-a-uuid'] }).ok).toBe(false);
    const ok = checkOfferTypeInput({
      kind: 'appointment',
      ...names,
      infoEn: ' Two visits ',
      specialtyIds: [SPECIALTY, SPECIALTY_2, SPECIALTY],
      bookNow: true,
    });
    expect(ok.ok && ok.value).toEqual({
      kind: 'appointment',
      nameAr: 'باقة',
      nameEn: 'Package',
      infoAr: '',
      infoEn: 'Two visits',
      specialtyIds: [SPECIALTY, SPECIALTY_2],
      bookNow: true,
      askSpecialty: false,
    });
  });

  it('keeps the toggle off when asked, and drops specialties for medicine', () => {
    const off = checkOfferTypeInput({ kind: 'appointment', ...names, specialtyIds: [SPECIALTY], bookNow: false });
    expect(off.ok && off.value.bookNow).toBe(false);
    const med = checkOfferTypeInput({ kind: 'medicine', ...names, specialtyIds: [SPECIALTY], bookNow: true });
    expect(med).toEqual({
      ok: true,
      value: {
        kind: 'medicine',
        nameAr: 'باقة',
        nameEn: 'Package',
        infoAr: '',
        infoEn: '',
        specialtyIds: [],
        bookNow: true,
        askSpecialty: false,
      },
    });
  });

  it('refuses an unknown kind and too-long names or info', () => {
    expect(checkOfferTypeInput({ kind: 'lab_test', ...names }).ok).toBe(false);
    expect(checkOfferTypeInput({ kind: 'medicine', nameAr: 'a'.repeat(81), nameEn: 'x' }).ok).toBe(false);
    expect(checkOfferTypeInput({ kind: 'medicine', ...names, infoEn: 'x'.repeat(501) }).ok).toBe(false);
  });
});

describe('askSpecialty', () => {
  it('needs no specialty list when the specialty is picked on the offer', () => {
    const r = checkOfferTypeInput({ kind: 'appointment', ...names, specialtyIds: [], askSpecialty: true });
    expect(r.ok && r.value).toMatchObject({ askSpecialty: true, specialtyIds: [] });
  });

  it('still needs a list when the toggle is off', () => {
    expect(checkOfferTypeInput({ kind: 'appointment', ...names, specialtyIds: [], askSpecialty: false }).ok).toBe(false);
  });

  it('checks the specialties sent with an offer', () => {
    expect(checkOfferSpecialties([]).ok).toBe(false);
    expect(checkOfferSpecialties(['nope']).ok).toBe(false);
    expect(checkOfferSpecialties([SPECIALTY, SPECIALTY])).toEqual({ ok: true, value: [SPECIALTY] });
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
