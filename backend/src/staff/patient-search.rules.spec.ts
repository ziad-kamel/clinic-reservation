import { parsePatientSearch } from './patient-search.rules';
import { recalculateForNewType } from './patient-type-recalc.rules';

describe('patient search text (card 3.2, FR-S6)', () => {
  it('finds the same phone in every spelling', () => {
    for (const typed of [
      '01012345678',
      '+201012345678',
      '201012345678',
      '00201012345678',
      '010 1234 5678',
    ]) {
      expect(parsePatientSearch(typed).phoneDigits).toBe('1012345678');
    }
  });

  it('treats letters as a name, not a phone', () => {
    const search = parsePatientSearch('  Ahmed  ');
    expect(search.name).toBe('Ahmed');
    expect(search.phoneDigits).toBeNull();
  });

  it('does not search by phone for fewer than 4 digits', () => {
    expect(parsePatientSearch('010').phoneDigits).toBeNull();
  });

  it('keeps a name that contains digits out of the phone search', () => {
    expect(parsePatientSearch('Room 2 patient').phoneDigits).toBeNull();
  });
});

describe('recalculating open bookings for a new patient type (card 3.2, D-17)', () => {
  const booking = { status: 'pending', priceSnapshot: 500, offerDiscountPercent: null };

  it('applies the new type discount to a pending visit', () => {
    expect(recalculateForNewType(booking, 10)).toEqual({
      typeDiscountPercent: 10,
      finalPrice: 450,
    });
  });

  it('applies the new type discount to a confirmed visit', () => {
    expect(recalculateForNewType({ ...booking, status: 'confirmed' }, 20)).toEqual({
      typeDiscountPercent: 20,
      finalPrice: 400,
    });
  });

  it('keeps the snapshotted offer when the type changes', () => {
    expect(recalculateForNewType({ ...booking, offerDiscountPercent: 20 }, 10)).toEqual({
      typeDiscountPercent: 10,
      finalPrice: 360,
    });
  });

  it('leaves completed, cancelled and missed visits unchanged', () => {
    for (const status of ['completed', 'cancelled', 'no_show']) {
      expect(recalculateForNewType({ ...booking, status }, 50)).toBeNull();
    }
  });

  it('removes the discount when the type goes back to 0', () => {
    expect(recalculateForNewType({ ...booking, priceSnapshot: 333.33 }, 0)?.finalPrice).toBe(
      333.33,
    );
  });
});
