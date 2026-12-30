import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { AuthService } from '../auth/auth.service';
import { hashPassword } from '../auth/password';
import { AuditService } from '../audit/audit.service';
import type { UserRole } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { canManageAccount, manageableRolesFor } from './account-rules';
import { generateTemporaryPassword } from './temporary-password';
import type { CreateAccountDto } from './dto/create-account.dto';
import type { UpdateAccountDto } from './dto/update-account.dto';

/** Fields returned for an account. The password hash is never selected. */
const ACCOUNT_SELECT = {
  id: true,
  fullName: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  // Doctors show their specialty in the account list. Other roles have no doctor profile.
  doctor: { select: { specialty: { select: { id: true, nameAr: true, nameEn: true } } } },
} as const;

@Injectable()
export class AccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  /** Accounts the actor is allowed to manage, in this clinic. */
  list(actor: AuthUser) {
    return this.prisma.user.findMany({
      where: { clinicId: actor.clinicId, role: { in: [...manageableRolesFor(actor.role)] } },
      orderBy: { fullName: 'asc' },
      select: ACCOUNT_SELECT,
    });
  }

  /** Creates a staff account and a temporary password. The password is returned once and never stored in clear. */
  async create(actor: AuthUser, dto: CreateAccountDto) {
    if (dto.role === 'manager' && actor.role !== 'super_admin' && actor.role !== 'chef_admin') {
      throw new ForbiddenException('Only the super-admin or chef-admin can create manager accounts.');
    }
    if (!canManageAccount(actor.role, dto.role)) {
      throw new ForbiddenException('You are not allowed to create this kind of account.');
    }

    const email = dto.email.trim().toLowerCase();
    const fullName = dto.fullName.trim();
    const existing = await this.prisma.user.findUnique({
      where: { clinicId_email: { clinicId: actor.clinicId, email } },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('An account with this email already exists.');
    }

    const temporaryPassword = generateTemporaryPassword();
    const passwordHash = await hashPassword(temporaryPassword);
    const account = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { clinicId: actor.clinicId, email, fullName, role: dto.role, passwordHash },
        select: ACCOUNT_SELECT,
      });
      if (user.role === 'doctor') {
        // Every doctor has a profile. Price, slot length and specialty are set in card 1.3.
        await tx.doctor.create({ data: { clinicId: actor.clinicId, userId: user.id } });
      }
      return user;
    });

    await this.audit.record(actor, 'create', 'users', account.id);
    return { account, temporaryPassword };
  }

  async update(actor: AuthUser, id: string, dto: UpdateAccountDto) {
    await this.findManaged(actor, id);
    const account = await this.prisma.user.update({
      where: { id },
      data: { fullName: dto.fullName.trim() },
      select: ACCOUNT_SELECT,
    });
    await this.audit.record(actor, 'update', 'users', id);
    return account;
  }

  /** Disabled accounts cannot sign in, and their sessions end now (D-141). */
  async disable(actor: AuthUser, id: string) {
    if (id === actor.subjectId) {
      throw new ForbiddenException('You cannot disable your own account.');
    }
    await this.findManaged(actor, id);
    const account = await this.prisma.user.update({
      where: { id },
      data: { isActive: false },
      select: ACCOUNT_SELECT,
    });
    await this.auth.endSessions('staff', id);
    await this.audit.record(actor, 'update', 'users', id);
    return account;
  }

  async enable(actor: AuthUser, id: string) {
    await this.findManaged(actor, id);
    const account = await this.prisma.user.update({
      where: { id },
      data: { isActive: true },
      select: ACCOUNT_SELECT,
    });
    await this.audit.record(actor, 'update', 'users', id);
    return account;
  }

  /** Sets a new temporary password and ends the account's sessions (D-140, D-141). */
  async resetPassword(actor: AuthUser, id: string) {
    await this.findManaged(actor, id);
    const temporaryPassword = generateTemporaryPassword();
    const account = await this.prisma.user.update({
      where: { id },
      data: { passwordHash: await hashPassword(temporaryPassword) },
      select: ACCOUNT_SELECT,
    });
    await this.auth.endSessions('staff', id);
    await this.audit.record(actor, 'update', 'users', id);
    return { account, temporaryPassword };
  }

  /** Loads an account in the actor's clinic and checks the actor may manage its role. */
  private async findManaged(actor: AuthUser, id: string): Promise<{ id: string; role: UserRole }> {
    const user = await this.prisma.user.findFirst({
      where: { id, clinicId: actor.clinicId },
      select: { id: true, role: true },
    });
    if (!user) {
      throw new NotFoundException('Account not found.');
    }
    if (!canManageAccount(actor.role, user.role)) {
      throw new ForbiddenException('You are not allowed to manage this account.');
    }
    return user;
  }
}
