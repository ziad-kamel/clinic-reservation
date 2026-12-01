import { randomUUID } from 'node:crypto';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import type { AuthUser } from '../../auth/auth.types';
import { PrismaService } from '../../prisma/prisma.service';
import { checkUpload, cleanFileName, objectPathFor, SIGNED_URL_SECONDS } from './test-result.rules';
import { TEST_RESULT_STORE, type TestResultStore } from './test-result-store';

export interface UploadedResultFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
}

const RESULT_SELECT = {
  id: true,
  fileName: true,
  mimeType: true,
  sizeBytes: true,
  appointmentId: true,
  createdAt: true,
  storagePath: true,
} as const;

type ResultRow = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  appointmentId: string | null;
  createdAt: Date;
  storagePath: string;
};

/** Staff upload and open test results (card 3.4, FR-S1). Every open is audited. */
@Injectable()
export class TestResultsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(TEST_RESULT_STORE) private readonly store: TestResultStore,
  ) {}

  async upload(
    actor: AuthUser,
    input: { patientId: string; appointmentId?: string },
    file: UploadedResultFile,
  ) {
    const check = checkUpload({ bytes: file.buffer, declaredMimeType: file.mimetype });
    if (!check.ok) {
      throw new BadRequestException(check.reason);
    }
    await this.requirePatient(actor, input.patientId);
    if (input.appointmentId) {
      const visit = await this.prisma.appointment.findFirst({
        where: { id: input.appointmentId, clinicId: actor.clinicId, patientId: input.patientId },
        select: { id: true },
      });
      if (!visit) {
        throw new NotFoundException('Appointment not found for this patient.');
      }
    }

    const fileId = randomUUID();
    const storagePath = objectPathFor(actor.clinicId, input.patientId, fileId, check.extension);
    await this.store.upload(storagePath, file.buffer, check.mimeType);
    let row: ResultRow;
    try {
      row = await this.prisma.testResult.create({
        data: {
          id: fileId,
          clinicId: actor.clinicId,
          patientId: input.patientId,
          appointmentId: input.appointmentId ?? null,
          uploadedByUserId: actor.subjectId,
          storagePath,
          fileName: cleanFileName(file.originalname),
          mimeType: check.mimeType,
          sizeBytes: file.buffer.length,
        },
        select: RESULT_SELECT,
      });
    } catch (err) {
      // Do not leave a file in the bucket that no row points to.
      await this.store.remove(storagePath).catch(() => undefined);
      throw err;
    }

    await this.audit.record(actor, 'create', 'test_results', row.id);
    return toResultView(row);
  }

  async listForPatient(actor: AuthUser, patientId: string) {
    await this.requirePatient(actor, patientId);
    const rows = await this.prisma.testResult.findMany({
      where: { clinicId: actor.clinicId, patientId },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: RESULT_SELECT,
    });
    return { items: rows.map(toResultView) };
  }

  /** A link that works for SIGNED_URL_SECONDS. Opening it is recorded in the audit log. */
  async signedUrl(actor: AuthUser, id: string) {
    const row = await this.prisma.testResult.findFirst({
      where: { id, clinicId: actor.clinicId },
      select: { id: true, storagePath: true },
    });
    if (!row) {
      throw new NotFoundException('Test result not found.');
    }
    const url = await this.store.signedUrl(row.storagePath, SIGNED_URL_SECONDS);
    await this.audit.recordView(actor, 'test_results', row.id);
    return { url, expiresInSeconds: SIGNED_URL_SECONDS };
  }

  private async requirePatient(actor: AuthUser, patientId: string): Promise<void> {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, clinicId: actor.clinicId },
      select: { id: true },
    });
    if (!patient) {
      throw new NotFoundException('Patient not found.');
    }
  }
}

export function toResultView(row: ResultRow) {
  return {
    id: row.id,
    fileName: row.fileName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    appointmentId: row.appointmentId,
    createdAt: row.createdAt.toISOString(),
  };
}
