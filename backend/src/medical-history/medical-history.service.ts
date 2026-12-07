import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import type { UpdateMedicalHistoryDto } from './dto/medical-history.dto';

const TABLE = 'medical_history_versions';
const SECTIONS = ['allergies', 'chronicConditions', 'currentMedications', 'pastSurgeries', 'notes'] as const;
type Section = (typeof SECTIONS)[number];

const VERSION_SELECT = {
  id: true,
  version: true,
  allergies: true,
  chronicConditions: true,
  currentMedications: true,
  pastSurgeries: true,
  notes: true,
  createdAt: true,
} as const;

/**
 * Prisma's default for an interactive transaction is a 2 s wait for a pooled connection (`maxWait`)
 * and a 5 s run time (`timeout`). From a distant database, or when the pool is busy, the wait can
 * run past 2 s and the save fails with P2028 before any row is written. The save is two short
 * statements, so a longer wait is safe and only changes the failure case.
 */
const SAVE_TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 15_000 } as const;

type VersionRow = { id: string; version: number; createdAt: Date } & Record<Section, string>;

function toApi(row: VersionRow | null) {
  const content = Object.fromEntries(SECTIONS.map((s) => [s, row ? row[s] : ''])) as Record<Section, string>;
  return {
    id: row?.id ?? null,
    version: row?.version ?? 0,
    savedAt: row?.createdAt ?? null,
    content,
  };
}

/**
 * A patient's medical history. Each save adds a new version; nothing is changed or deleted (FR-P6, D-154).
 * Only patients use these endpoints. Reads and saves are audited (NFR-3).
 */
@Injectable()
export class MedicalHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Latest version. A patient who has never saved gets version 0 with empty sections. */
  async getCurrent(actor: AuthUser) {
    requirePatient(actor);
    const row = await this.latest(actor);
    if (row) {
      await this.audit.recordView(actor, TABLE, row.id);
    }
    return toApi(row);
  }

  /** Adds a new version with the next number. Earlier versions stay as they are. */
  async save(actor: AuthUser, dto: UpdateMedicalHistoryDto) {
    requirePatient(actor);
    const content = Object.fromEntries(SECTIONS.map((s) => [s, dto[s].trim()])) as Record<Section, string>;

    let row: VersionRow;
    try {
      row = await this.prisma.$transaction(async (tx) => {
        const last = await tx.medicalHistoryVersion.findFirst({
          where: { patientId: actor.subjectId, clinicId: actor.clinicId },
          orderBy: { version: 'desc' },
          select: { version: true },
        });
        return tx.medicalHistoryVersion.create({
          data: {
            clinicId: actor.clinicId,
            patientId: actor.subjectId,
            version: (last?.version ?? 0) + 1,
            ...content,
          },
          select: VERSION_SELECT,
        });
      }, SAVE_TRANSACTION_OPTIONS);
    } catch (err) {
      // Two saves from two screens at once: the unique (patient, version) index refuses the second.
      if ((err as { code?: string }).code === 'P2002') {
        throw new ConflictException('Your history was saved from another screen. Reload the page and try again.');
      }
      throw err;
    }

    await this.audit.record(actor, 'create', TABLE, row.id);
    return toApi(row);
  }

  private latest(actor: AuthUser) {
    return this.prisma.medicalHistoryVersion.findFirst({
      where: { patientId: actor.subjectId, clinicId: actor.clinicId },
      orderBy: { version: 'desc' },
      select: VERSION_SELECT,
    });
  }
}

function requirePatient(actor: AuthUser): void {
  if (actor.subjectType !== 'patient') {
    throw new ForbiddenException('Only patients keep a medical history.');
  }
}
