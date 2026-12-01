import { BadRequestException, ForbiddenException } from '@nestjs/common';

/**
 * Prescription rules (card 4.2, FR-D4, FR-D7, BR-10, BR-11, D-175).
 * A line is a structured medicine or free text. The author may change a prescription for 24 hours after it was
 * written. Only the author can change it. Nothing is ever deleted.
 */

export const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;
export const MAX_LINES = 30;
export const LINE_KINDS = ['structured', 'free_text'] as const;
export type LineKind = (typeof LINE_KINDS)[number];

/** A line as the doctor sends it. Structured lines use medicine, dosage, frequency and duration; free text uses text. */
export interface LineInput {
  kind: LineKind;
  medicine?: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  text?: string;
}

/** A line as stored, with its position. */
export interface LineRow {
  position: number;
  kind: LineKind;
  medicine: string | null;
  dosage: string | null;
  frequency: string | null;
  duration: string | null;
  freeText: string | null;
}

const clean = (value: string | undefined): string | null => {
  const trimmed = (value ?? '').trim();
  return trimmed === '' ? null : trimmed;
};

/** Checks and normalises the lines a doctor sends. Throws a 400 with the reason in plain words. */
export function normalizeLines(lines: LineInput[]): LineRow[] {
  if (lines.length === 0) {
    throw new BadRequestException('A prescription needs at least one line.');
  }
  if (lines.length > MAX_LINES) {
    throw new BadRequestException(`A prescription can have at most ${MAX_LINES} lines.`);
  }
  return lines.map((line, index): LineRow => {
    if (line.kind === 'free_text') {
      const text = clean(line.text);
      if (!text) {
        throw new BadRequestException(`Line ${index + 1} needs text.`);
      }
      if (
        clean(line.medicine) ||
        clean(line.dosage) ||
        clean(line.frequency) ||
        clean(line.duration)
      ) {
        throw new BadRequestException(
          `Line ${index + 1} is free text, so it cannot also have a medicine.`,
        );
      }
      return {
        position: index,
        kind: 'free_text',
        medicine: null,
        dosage: null,
        frequency: null,
        duration: null,
        freeText: text,
      };
    }
    const medicine = clean(line.medicine);
    if (!medicine) {
      throw new BadRequestException(`Line ${index + 1} needs a medicine name.`);
    }
    if (clean(line.text)) {
      throw new BadRequestException(
        `Line ${index + 1} is a structured medicine, so it cannot also have free text.`,
      );
    }
    return {
      position: index,
      kind: 'structured',
      medicine,
      dosage: clean(line.dosage),
      frequency: clean(line.frequency),
      duration: clean(line.duration),
      freeText: null,
    };
  });
}

/** The moment the author's edit window closes. */
export function editableUntil(createdAt: Date): Date {
  return new Date(createdAt.getTime() + EDIT_WINDOW_MS);
}

/** Null when the actor may change the prescription now. Otherwise the reason, in plain words. */
export function editBlock(
  prescription: { createdAt: Date; doctorId: string },
  actorDoctorId: string,
  now: Date,
): string | null {
  if (prescription.doctorId !== actorDoctorId) {
    return 'Only the doctor who wrote this prescription can change it.';
  }
  if (now.getTime() > editableUntil(prescription.createdAt).getTime()) {
    return 'This prescription is locked. It could be changed only within 24 hours of being written.';
  }
  return null;
}

export function assertEditable(
  prescription: { createdAt: Date; doctorId: string },
  actorDoctorId: string,
  now: Date,
): void {
  const block = editBlock(prescription, actorDoctorId, now);
  if (block) {
    throw new ForbiddenException(block);
  }
}

/** A stored line as the database returns it. The kind is checked by the database, so it is read as text here. */
export interface PrescriptionItemRecord extends Omit<LineRow, 'kind'> {
  id: string;
  kind: string;
}

export function toItemView(row: PrescriptionItemRecord) {
  return {
    id: row.id,
    position: row.position,
    kind: row.kind,
    medicine: row.medicine,
    dosage: row.dosage,
    frequency: row.frequency,
    duration: row.duration,
    freeText: row.freeText,
  };
}

export interface PrescriptionRecord {
  id: string;
  appointmentId: string;
  doctorId: string;
  createdAt: Date;
  doctor: { user: { fullName: string } };
  items: PrescriptionItemRecord[];
}

/** A prescription for the doctor's screens. `editable` is true only for the author inside the window. */
export function toPrescriptionView(row: PrescriptionRecord, actorDoctorId: string, now: Date) {
  return {
    id: row.id,
    appointmentId: row.appointmentId,
    writtenAt: row.createdAt.toISOString(),
    editableUntil: editableUntil(row.createdAt).toISOString(),
    editable: editBlock(row, actorDoctorId, now) === null,
    doctor: { id: row.doctorId, name: row.doctor.user.fullName },
    items: [...row.items].sort((a, b) => a.position - b.position).map(toItemView),
  };
}

/** Visits a doctor can write a prescription for. Pending and cancelled or missed visits are not finished or confirmed. */
export const PRESCRIBABLE_STATUSES = ['confirmed', 'completed'] as const;

export function canPrescribe(status: string): boolean {
  return (PRESCRIBABLE_STATUSES as readonly string[]).includes(status);
}
