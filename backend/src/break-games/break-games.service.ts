import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { BREAK_GAME_KEYS, isBreakGameKey, type BreakGameKey } from './break-games.rules';

/** Which break games the chef-admin has switched off for this clinic (D-377). */
@Injectable()
export class BreakGamesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** The switched-off games. An unknown stored value is ignored. */
  async getDisabled(clinicId: string): Promise<BreakGameKey[]> {
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { breakGamesOff: true },
    });
    return (clinic?.breakGamesOff ?? []).filter(isBreakGameKey);
  }

  /** Saves the switched-off games in the page's order. Every other game is on. */
  async setDisabled(actor: AuthUser, keys: BreakGameKey[]): Promise<{ disabled: BreakGameKey[] }> {
    const disabled = BREAK_GAME_KEYS.filter((key) => keys.includes(key));
    await this.prisma.clinic.update({
      where: { id: actor.clinicId },
      data: { breakGamesOff: disabled },
    });
    await this.audit.record(actor, 'update', 'clinics', actor.clinicId);
    return { disabled };
  }
}
