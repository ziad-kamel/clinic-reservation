import { labTestScope, LAB_OFFER_NEEDS_TESTS } from './offer.rules';

describe('labTestScope (card 12.13)', () => {
  it('covers every lab test when the form does not say otherwise', () => {
    expect(labTestScope('lab_test', undefined, ['a'])).toEqual({
      allLabTests: true,
      labTestIds: [],
    });
    expect(labTestScope('lab_test', true, ['a'])).toEqual({ allLabTests: true, labTestIds: [] });
  });

  it('keeps the named tests once, for a lab offer that is not for all tests', () => {
    expect(labTestScope('lab_test', false, ['a', 'b', 'a'])).toEqual({
      allLabTests: false,
      labTestIds: ['a', 'b'],
    });
  });

  it('never names tests for an appointment or medicine offer', () => {
    expect(labTestScope('appointment', false, ['a'])).toEqual({
      allLabTests: true,
      labTestIds: [],
    });
    expect(labTestScope('medicine', false, ['a'])).toEqual({ allLabTests: true, labTestIds: [] });
  });

  it('has a message for a lab offer with no tests picked', () => {
    expect(LAB_OFFER_NEEDS_TESTS).toMatch(/Choose the lab tests/);
  });
});
