import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { LabService } from './lab.service';

const staff = {
  clinicId: 'clinic-1',
  subjectId: 'user-1',
  subjectType: 'user',
} as never as AuthUser;
const patient = {
  clinicId: 'clinic-1',
  subjectId: 'patient-1',
  subjectType: 'patient',
} as never as AuthUser;

type Booking = {
  publishedAt: Date | null;
  payment: { id: string } | null;
  items: { id?: string; result: { id: string; flag?: string | null } | null }[];
};

function setup(booking: Booking | null, patientRows: unknown[] = []) {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    labBooking: {
      findFirst: jest.fn().mockResolvedValue(booking),
      update: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue(patientRows),
    },
    labResult: {
      upsert: jest.fn().mockResolvedValue({ id: 'result-1', value: 'Normal' }),
    },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const lab = new LabService(prisma as never, audit as never);
  return { lab, tx, audit };
}

const paid = { id: 'payment-1' };
const item = (id: string, withResult: boolean) => ({
  id,
  result: withResult ? { id: `r-${id}`, flag: 'normal' } : null,
});

describe('LabService.saveResult (card 12.6, D-245)', () => {
  it('saves a trimmed value for one test and records the audit', async () => {
    const { lab, tx, audit } = setup({
      publishedAt: null,
      payment: paid,
      items: [{ id: 'item-1', result: null }],
    });
    const out = await lab.saveResult(staff, 'booking-1', 'item-1', '  13.2 g/dL  ', 'high');
    expect(tx.labResult.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { labBookingItemId: 'item-1' },
        create: expect.objectContaining({
          value: '13.2 g/dL',
          flag: 'high',
          enteredByUserId: 'user-1',
        }),
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(staff, 'update', 'lab_results', 'result-1');
    expect(out).toEqual({ itemId: 'item-1', value: 'Normal', calculated: [] });
  });

  it('refuses an empty value', async () => {
    const { lab, tx } = setup({
      publishedAt: null,
      payment: paid,
      items: [{ id: 'item-1', result: null }],
    });
    await expect(
      lab.saveResult(staff, 'booking-1', 'item-1', '   ', 'normal'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.labResult.upsert).not.toHaveBeenCalled();
  });

  it('refuses a flag other than high, normal or low', async () => {
    const { lab, tx } = setup({
      publishedAt: null,
      payment: paid,
      items: [{ id: 'item-1', result: null }],
    });
    await expect(
      lab.saveResult(staff, 'booking-1', 'item-1', 'Normal', 'critical'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.labResult.upsert).not.toHaveBeenCalled();
  });

  it('refuses before the booking is paid', async () => {
    const { lab, tx } = setup({
      publishedAt: null,
      payment: null,
      items: [{ id: 'item-1', result: null }],
    });
    await expect(
      lab.saveResult(staff, 'booking-1', 'item-1', 'Normal', 'normal'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.labResult.upsert).not.toHaveBeenCalled();
  });

  it('refuses once the results are published (locked)', async () => {
    const { lab, tx } = setup({
      publishedAt: new Date(),
      payment: paid,
      items: [{ id: 'item-1', result: { id: 'r' } }],
    });
    await expect(
      lab.saveResult(staff, 'booking-1', 'item-1', 'Changed', 'normal'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.labResult.upsert).not.toHaveBeenCalled();
  });

  it('refuses a test that is not on the booking', async () => {
    const { lab } = setup({ publishedAt: null, payment: paid, items: [] });
    await expect(
      lab.saveResult(staff, 'booking-1', 'other', 'Normal', 'normal'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('reports a booking outside the clinic as not found', async () => {
    const { lab } = setup(null);
    await expect(
      lab.saveResult(staff, 'missing', 'item-1', 'Normal', 'normal'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('LabService.publish (card 12.6, D-245)', () => {
  it('publishes once every test has a value and the booking is paid', async () => {
    const { lab, tx, audit } = setup({
      publishedAt: null,
      payment: paid,
      items: [item('a', true), item('b', true)],
    });
    const out = await lab.publish(staff, 'booking-1');
    expect(tx.labBooking.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'booking-1' },
        data: expect.objectContaining({ publishedByUserId: 'user-1' }),
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(staff, 'update', 'lab_bookings', 'booking-1');
    expect(typeof out.publishedAt).toBe('string');
  });

  it('refuses while a test has no flag', async () => {
    const { lab, tx } = setup({
      publishedAt: null,
      payment: paid,
      items: [item('a', true), { id: 'b', result: { id: 'r-b', flag: null } }],
    });
    await expect(lab.publish(staff, 'booking-1')).rejects.toBeInstanceOf(ConflictException);
    expect(tx.labBooking.update).not.toHaveBeenCalled();
  });

  it('refuses while a test has no value', async () => {
    const { lab, tx } = setup({
      publishedAt: null,
      payment: paid,
      items: [item('a', true), item('b', false)],
    });
    await expect(lab.publish(staff, 'booking-1')).rejects.toBeInstanceOf(ConflictException);
    expect(tx.labBooking.update).not.toHaveBeenCalled();
  });

  it('refuses an unpaid booking', async () => {
    const { lab, tx } = setup({ publishedAt: null, payment: null, items: [item('a', true)] });
    await expect(lab.publish(staff, 'booking-1')).rejects.toBeInstanceOf(ConflictException);
    expect(tx.labBooking.update).not.toHaveBeenCalled();
  });

  it('refuses to publish twice', async () => {
    const { lab, tx } = setup({ publishedAt: new Date(), payment: paid, items: [item('a', true)] });
    await expect(lab.publish(staff, 'booking-1')).rejects.toBeInstanceOf(ConflictException);
    expect(tx.labBooking.update).not.toHaveBeenCalled();
  });
});

describe('LabService.resultsForPatient (card 12.6, D-245)', () => {
  it('lists only published bookings of this patient', async () => {
    const publishedAt = new Date('2026-12-04T10:00:00Z');
    const { lab, tx } = setup(null, [
      {
        id: 'booking-1',
        publishedAt,
        items: [
          { nameAr: 'هيموجلوبين', nameEn: 'Hemoglobin', result: { value: '13.2', flag: 'high' } },
        ],
      },
    ]);
    const out = await lab.resultsForPatient(patient);
    expect(tx.labBooking.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ patientId: 'patient-1', publishedAt: { not: null } }),
      }),
    );
    expect(out.items).toEqual([
      {
        id: 'booking-1',
        publishedAt: '2026-12-04T10:00:00.000Z',
        tests: [{ nameAr: 'هيموجلوبين', nameEn: 'Hemoglobin', value: '13.2', flag: 'high' }],
      },
    ]);
  });

  it('refuses staff, who have no patient results', async () => {
    const { lab } = setup(null);
    await expect(lab.resultsForPatient(staff)).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('LabService calculated tests (card 12.10)', () => {
  function withCalculation(
    items: unknown[],
    stored: { items?: unknown[]; inputs?: unknown[] } = {},
  ) {
    const built = setup({ publishedAt: null, payment: paid, items: items as never });
    Object.assign(built.tx, {
      labBookingItem: { findMany: jest.fn().mockResolvedValue(stored.items ?? []) },
      labFormulaInput: { findMany: jest.fn().mockResolvedValue(stored.inputs ?? []) },
    });
    return built;
  }

  it('refuses a calculated value while one of its source tests has no value', async () => {
    const { lab, tx } = withCalculation(
      [{ id: 'calc-item', labTestId: 'calc', kind: 'calculated', formula: 'sum', result: null }],
      {
        items: [{ id: 'calc-item', labTestId: 'calc', formula: 'sum', result: null }],
        inputs: [{ sourceTestId: 'a' }, { sourceTestId: 'b' }],
      },
    );
    await expect(
      lab.saveResult(staff, 'booking-1', 'calc-item', '', 'normal'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.labResult.upsert).not.toHaveBeenCalled();
  });

  it('saves the worked-out value of a calculated test, with the flag chosen by staff', async () => {
    const { lab, tx } = withCalculation(
      [{ id: 'calc-item', labTestId: 'calc', kind: 'calculated', formula: 'sum', result: null }],
      {
        items: [
          { id: 'calc-item', labTestId: 'calc', formula: 'sum', result: null },
          { id: 'a-item', labTestId: 'a', formula: null, result: { value: '2' } },
          { id: 'b-item', labTestId: 'b', formula: null, result: { value: '3' } },
        ],
        inputs: [{ sourceTestId: 'a' }, { sourceTestId: 'b' }],
      },
    );
    await lab.saveResult(staff, 'booking-1', 'calc-item', 'ignored', 'high');
    expect(tx.labResult.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { labBookingItemId: 'calc-item' },
        create: expect.objectContaining({ value: '5.00', flag: 'high' }),
      }),
    );
  });

  it('works the calculated test out again when one of its source values is saved', async () => {
    const { lab, tx } = withCalculation(
      [
        { id: 'a-item', labTestId: 'a', kind: 'single', formula: null, result: null },
        { id: 'calc-item', labTestId: 'calc', kind: 'calculated', formula: 'sum', result: null },
      ],
      {
        items: [
          { id: 'a-item', labTestId: 'a', kind: 'single', formula: null, result: { value: '2' } },
          { id: 'b-item', labTestId: 'b', kind: 'single', formula: null, result: { value: '3' } },
          { id: 'calc-item', labTestId: 'calc', kind: 'calculated', formula: 'sum', result: null },
        ],
        inputs: [{ sourceTestId: 'a' }, { sourceTestId: 'b' }],
      },
    );
    const out = await lab.saveResult(staff, 'booking-1', 'a-item', '2', 'normal');
    expect(tx.labResult.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { labBookingItemId: 'calc-item' },
        update: expect.objectContaining({ value: '5.00' }),
      }),
    );
    // The screen gets the new value in the same response, so it shows without a page refresh.
    expect(out.calculated).toEqual([{ itemId: 'calc-item', value: '5.00' }]);
  });
});
