import { LabService } from './lab.service';
import { offerForTest, type LabOffer } from './lab.rules';

const T1 = '11111111-1111-4111-8111-111111111111';
const T2 = '22222222-2222-4222-8222-222222222222';

const offer = (id: string, discountPercent: number, extra: Partial<LabOffer> = {}): LabOffer => ({
  id,
  titleAr: id,
  titleEn: id,
  discountPercent,
  endsAt: new Date('2026-12-31T00:00:00Z'),
  ...extra,
});

describe('offerForTest (card 12.13)', () => {
  it('covers every lab test when the offer covers all of them', () => {
    expect(offerForTest([offer('all', 20, { allLabTests: true })], { id: T1, price: 100 })?.id).toBe('all');
    expect(offerForTest([offer('legacy', 20)], { id: T2, price: 100 })?.id).toBe('legacy');
  });

  it('covers only the tests an offer names', () => {
    const offers = [offer('only-t1', 30, { allLabTests: false, labTestIds: [T1] })];
    expect(offerForTest(offers, { id: T1, price: 100 })?.id).toBe('only-t1');
    expect(offerForTest(offers, { id: T2, price: 100 })).toBeNull();
  });

  it('picks the biggest offer that covers the test', () => {
    const offers = [
      offer('all-10', 10, { allLabTests: true }),
      offer('t2-40', 40, { allLabTests: false, labTestIds: [T2] }),
      offer('t1-25', 25, { allLabTests: false, labTestIds: [T1] }),
    ];
    expect(offerForTest(offers, { id: T1, price: 100 })?.id).toBe('t1-25');
    expect(offerForTest(offers, { id: T2, price: 100 })?.id).toBe('t2-40');
  });
});

describe('LabService.preview with offers that cover some tests (card 12.13)', () => {
  function setup(offers: unknown[]) {
    const prisma = {
      patient: {
        findFirst: jest.fn().mockResolvedValue({
          patientType: { nameAr: 'عادي', nameEn: 'Regular', discountPercent: 0 },
        }),
      },
      labTest: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: T1,
            nameAr: 'سكر',
            nameEn: 'Glucose',
            price: 100,
            kind: 'single',
            formula: null,
            outsourced: false,
          },
          {
            id: T2,
            nameAr: 'دهون',
            nameEn: 'Lipids',
            price: 200,
            kind: 'single',
            formula: null,
            outsourced: false,
          },
        ]),
      },
      offer: { findMany: jest.fn().mockResolvedValue(offers) },
    };
    return new LabService(prisma as never, { record: jest.fn() } as never);
  }

  it('discounts only the tests the offer covers', async () => {
    const lab = setup([
      {
        id: 'o1',
        titleAr: 'o',
        titleEn: 'o',
        discountPercent: 50,
        endsAt: new Date('2026-12-31T00:00:00Z'),
        allLabTests: false,
        labTests: [{ labTestId: T1 }],
      },
    ]);
    const out = await lab.preview('clinic-1', 'patient-1', [T1, T2]);
    const byId = Object.fromEntries(out.lines.map((line) => [line.labTestId, line]));
    expect(byId[T1].finalPrice).toBe(50);
    expect(byId[T2].finalPrice).toBe(200);
    expect(out.total).toBe(250);
  });

  it('treats an offer that covers all lab tests as before', async () => {
    const lab = setup([
      {
        id: 'o1',
        titleAr: 'o',
        titleEn: 'o',
        discountPercent: 10,
        endsAt: new Date('2026-12-31T00:00:00Z'),
        allLabTests: true,
        labTests: [],
      },
    ]);
    const out = await lab.preview('clinic-1', 'patient-1', [T1, T2]);
    expect(out.total).toBe(270);
  });
});
