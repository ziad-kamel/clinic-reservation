import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  assertEditable,
  editBlock,
  normalizeLines,
  toPrescriptionView,
  type PrescriptionRecord,
} from './prescription.rules';

const WRITTEN_AT = new Date('2026-12-01T10:00:00Z');
const HOUR = 60 * 60 * 1000;
const AUTHOR = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';

const prescription = { createdAt: WRITTEN_AT, doctorId: AUTHOR };

describe('prescription lines (card 4.2)', () => {
  it('keeps structured and free-text lines in the order sent', () => {
    const rows = normalizeLines([
      {
        kind: 'structured',
        medicine: ' Amoxicillin ',
        dosage: '500 mg',
        frequency: '3x daily',
        duration: '7 days',
      },
      { kind: 'free_text', text: 'Drink plenty of water' },
    ]);
    expect(rows).toEqual([
      {
        position: 0,
        kind: 'structured',
        medicine: 'Amoxicillin',
        dosage: '500 mg',
        frequency: '3x daily',
        duration: '7 days',
        freeText: null,
      },
      {
        position: 1,
        kind: 'free_text',
        medicine: null,
        dosage: null,
        frequency: null,
        duration: null,
        freeText: 'Drink plenty of water',
      },
    ]);
  });

  it('refuses a structured line without a medicine', () => {
    expect(() => normalizeLines([{ kind: 'structured', dosage: '1 tab' }])).toThrow(
      BadRequestException,
    );
  });

  it('refuses a free-text line that also has a medicine', () => {
    expect(() =>
      normalizeLines([{ kind: 'free_text', text: 'Rest', medicine: 'Panadol' }]),
    ).toThrow(BadRequestException);
  });

  it('refuses an empty prescription', () => {
    expect(() => normalizeLines([])).toThrow(BadRequestException);
  });
});

describe('the 24-hour author lock (card 4.2, D-175)', () => {
  it('lets the author change it at 23 hours', () => {
    expect(editBlock(prescription, AUTHOR, new Date(WRITTEN_AT.getTime() + 23 * HOUR))).toBeNull();
  });

  it('refuses the author at 25 hours', () => {
    expect(editBlock(prescription, AUTHOR, new Date(WRITTEN_AT.getTime() + 25 * HOUR))).toMatch(
      /locked/,
    );
    expect(() =>
      assertEditable(prescription, AUTHOR, new Date(WRITTEN_AT.getTime() + 25 * HOUR)),
    ).toThrow(ForbiddenException);
  });

  it('refuses another doctor even inside the window', () => {
    expect(() =>
      assertEditable(prescription, OTHER, new Date(WRITTEN_AT.getTime() + HOUR)),
    ).toThrow(ForbiddenException);
  });

  it('marks the prescription editable only for its author inside the window', () => {
    const record: PrescriptionRecord = {
      id: 'p1',
      appointmentId: 'a1',
      doctorId: AUTHOR,
      createdAt: WRITTEN_AT,
      doctor: { user: { fullName: 'Dr. Hala' } },
      items: [
        {
          id: 'i2',
          position: 1,
          kind: 'free_text',
          medicine: null,
          dosage: null,
          frequency: null,
          duration: null,
          freeText: 'Rest',
        },
        {
          id: 'i1',
          position: 0,
          kind: 'structured',
          medicine: 'Panadol',
          dosage: null,
          frequency: null,
          duration: null,
          freeText: null,
        },
      ],
    };
    const now = new Date(WRITTEN_AT.getTime() + HOUR);
    expect(toPrescriptionView(record, AUTHOR, now).editable).toBe(true);
    expect(toPrescriptionView(record, OTHER, now).editable).toBe(false);
    expect(
      toPrescriptionView(record, AUTHOR, new Date(WRITTEN_AT.getTime() + 25 * HOUR)).editable,
    ).toBe(false);
    expect(toPrescriptionView(record, OTHER, now).items.map((item) => item.position)).toEqual([
      0, 1,
    ]);
  });
});
