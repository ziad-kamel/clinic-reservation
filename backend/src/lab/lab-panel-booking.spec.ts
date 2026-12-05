import { BadRequestException } from '@nestjs/common';
import { LabService } from './lab.service';

const PANEL = '11111111-1111-4111-8111-111111111111';
const CHILD = '22222222-2222-4222-8222-222222222222';
const CALC = '33333333-3333-4333-8333-333333333333';
const SOURCE = '44444444-4444-4444-8444-444444444444';

const test = (
  id: string,
  nameEn: string,
  price: number,
  kind = 'single',
  formula: string | null = null,
) => ({
  id,
  nameAr: nameEn,
  nameEn,
  price,
  kind,
  formula,
});

function setup(
  selectedRows: unknown[],
  extraRows: unknown[],
  members: unknown[],
  inputs: unknown[],
) {
  const prisma = {
    patient: {
      findFirst: jest.fn().mockResolvedValue({
        patientType: { nameAr: 'عام', nameEn: 'General', discountPercent: 0 },
      }),
    },
    labTest: {
      findMany: jest.fn().mockResolvedValueOnce(selectedRows).mockResolvedValueOnce(extraRows),
    },
    labPanelItem: { findMany: jest.fn().mockResolvedValue(members) },
    labFormulaInput: { findMany: jest.fn().mockResolvedValue(inputs) },
    offer: { findMany: jest.fn().mockResolvedValue([]) },
  };
  return new LabService(prisma as never, { record: jest.fn() } as never);
}

describe('LabService booking panels and calculated tests (card 12.10)', () => {
  it('books a panel with its tests at no extra charge, and prices only the panel', async () => {
    const lab = setup(
      [test(PANEL, 'Panel', 100, 'panel')],
      [test(CHILD, 'Child', 40)],
      [{ testId: CHILD }],
      [],
    );
    const out = await lab.preview('clinic-1', 'patient-1', [PANEL]);
    const lines = out.lines.map((line) => ({
      name: line.nameEn,
      price: line.priceSnapshot,
      final: line.finalPrice,
    }));
    expect(lines).toEqual([
      { name: 'Panel', price: 100, final: 100 },
      { name: 'Child', price: 0, final: 0 },
    ]);
    expect(out.total).toBe(100);
  });

  it('books a calculated test with its source tests, priced like any test', async () => {
    const lab = setup(
      [test(CALC, 'Ratio', 30, 'calculated', 'ratio')],
      [test(SOURCE, 'Source', 25)],
      [],
      [{ sourceTestId: SOURCE }],
    );
    const out = await lab.preview('clinic-1', 'patient-1', [CALC]);
    expect(out.lines.map((line) => line.nameEn)).toEqual(['Ratio', 'Source']);
    expect(out.total).toBe(55);
  });

  it('refuses a calculated test whose source test is not active', async () => {
    const lab = setup(
      [test(CALC, 'Ratio', 30, 'calculated', 'ratio')],
      [],
      [],
      [{ sourceTestId: SOURCE }],
    );
    await expect(lab.preview('clinic-1', 'patient-1', [CALC])).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
