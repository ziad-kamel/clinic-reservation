import {
  biggestLabOffer,
  labTotal,
  pageCount,
  pageRange,
  patientSearch,
  priceLabTest,
  uniqueTestIds,
  type LabOffer,
} from './lab.rules';

const cbc = { id: 'a', nameAr: 'صورة دم', nameEn: 'CBC', price: 100 };
const offer = (id: string, discountPercent: number, endsAt = '2026-12-10T00:00:00Z'): LabOffer => ({
  id,
  titleAr: 'عرض',
  titleEn: 'Offer',
  discountPercent,
  endsAt: new Date(endsAt),
});

describe('lab pricing', () => {
  it('prices a test with no discounts at its list price', () => {
    const line = priceLabTest(cbc, 0, null);
    expect(line.finalPrice).toBe(100);
    expect(line.offerId).toBeNull();
    expect(line.offerDiscountPercent).toBeNull();
  });

  it('applies the patient-type discount and then the offer, each rounded to the cent (D-194)', () => {
    const line = priceLabTest(cbc, 10, offer('o1', 20));
    expect(line.finalPrice).toBe(72); // 100 x 0.9 x 0.8
    expect(line.offerId).toBe('o1');
    expect(line.offerDiscountPercent).toBe(20);
    expect(line.typeDiscountPercent).toBe(10);
  });

  it('picks the biggest offer, and on a tie the one that ends first (BR-15, D-68)', () => {
    expect(biggestLabOffer([offer('small', 10), offer('big', 30)])?.id).toBe('big');
    expect(
      biggestLabOffer([offer('late', 20, '2026-12-20T00:00:00Z'), offer('early', 20)])?.id,
    ).toBe('early');
    expect(biggestLabOffer([])).toBeNull();
  });

  it('sums the total in cents', () => {
    const lines = [
      priceLabTest(cbc, 0, null),
      priceLabTest({ ...cbc, id: 'b', price: 0.1 }, 0, null),
    ];
    expect(labTotal(lines)).toBe(100.1);
  });

  it('keeps the first copy of each test id, in order', () => {
    expect(uniqueTestIds(['b', 'a', 'b'])).toEqual(['b', 'a']);
  });

  it('works out one page of the list, with a default size and a cap of 50', () => {
    expect(pageRange(undefined, undefined)).toEqual({ skip: 0, take: 20, page: 1, pageSize: 20 });
    expect(pageRange(3, 10)).toEqual({ skip: 20, take: 10, page: 3, pageSize: 10 });
    expect(pageRange(1, 500).pageSize).toBe(50);
    expect(pageRange(0, 0)).toEqual({ skip: 0, take: 1, page: 1, pageSize: 1 });
  });

  it('counts pages, with at least one page even when empty', () => {
    expect(pageCount(0, 20)).toBe(1);
    expect(pageCount(20, 20)).toBe(1);
    expect(pageCount(21, 20)).toBe(2);
  });

  it('reads a patient search as a phone number or a name (card 12.4)', () => {
    expect(patientSearch(' ')).toBeNull();
    expect(patientSearch('0100 123 4567')).toEqual({ by: 'phone', digits: '1001234567' });
    expect(patientSearch('+20 100 123 4567')).toEqual({ by: 'phone', digits: '1001234567' });
    expect(patientSearch('Ahmed')).toEqual({ by: 'name', text: 'Ahmed' });
  });
});
