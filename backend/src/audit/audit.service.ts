import { BadRequestException, Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';

/** What happened. Keep this list short and add to it deliberately. */
export type AuditAction = 'create' | 'update' | 'delete' | 'view' | 'login' | 'logout';

const TABLE_NAME = /^[a-z_]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Append-only audit trail (NFR-3, D-108). The database refuses UPDATE, DELETE and
 * TRUNCATE on audit_log, so this service only ever inserts.
 */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /** Appends one row for the signed-in actor. The actor's clinic is recorded with it. */
  async record(actor: AuthUser, action: AuditAction, table: string, recordId?: string): Promise<void> {
    if (!TABLE_NAME.test(table)) {
      throw new BadRequestException(`Invalid audit table name: ${table}`);
    }
    if (recordId !== undefined && !UUID.test(recordId)) {
      throw new BadRequestException('Invalid audit record id');
    }

    await this.prisma.auditLog.create({
      data: {
        clinicId: actor.clinicId,
        actorType: actor.subjectType,
        actorId: actor.subjectId,
        action,
        tableName: table,
        recordId: recordId ?? null,
      },
    });
  }

  /**
   * Call this in any service that returns a clinical record (history, prescriptions,
   * test results, visit notes). Each view is logged, so the record can be traced later.
   */
  recordView(actor: AuthUser, table: string, recordId: string): Promise<void> {
    return this.record(actor, 'view', table, recordId);
  }
}
