import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { ACCESS_TOKEN_TTL_SECONDS, REFRESH_TOKEN_TTL_MS } from './auth.constants';
import type { AccessTokenPayload, AuthUser, SubjectType } from './auth.types';
import { normalizeEgyptianMobile } from './phone';
import { hashPassword, verifyPassword } from './password';
import { generateRefreshToken, hashRefreshToken } from './tokens';
import type { UserRole } from '../generated/prisma/client';

const INVALID_CREDENTIALS = 'Invalid credentials';
const SESSION_ENDED = 'Your session has ended. Please sign in again.';

export interface Session {
  accessToken: string;
  refreshToken: string;
}

interface SubjectRef {
  clinicId: string;
  subjectType: SubjectType;
  subjectId: string;
  role?: UserRole;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  /** Staff login by email within a clinic. Disabled accounts cannot log in. */
  async loginStaff(input: { clinicId: string; email: string; password: string }) {
    const user = await this.prisma.user.findUnique({
      where: { clinicId_email: { clinicId: input.clinicId, email: input.email.trim().toLowerCase() } },
    });
    if (
      !user ||
      !user.isActive ||
      !user.passwordHash ||
      !(await verifyPassword(user.passwordHash, input.password))
    ) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    const session = await this.issueSession({
      clinicId: user.clinicId,
      subjectType: 'staff',
      subjectId: user.id,
      role: user.role,
    });
    return {
      session,
      user: { id: user.id, fullName: user.fullName, role: user.role, clinicId: user.clinicId },
    };
  }

  /**
   * Self-registration (card 2.1, D-151 to D-153). The patient gets the clinic's default type ("normal"),
   * and is signed in straight away. A phone number can be registered once per clinic.
   */
  async registerPatient(input: {
    clinicId: string;
    fullName: string;
    phone: string;
    password: string;
    consentWhatsapp: boolean;
  }) {
    const phone = normalizeEgyptianMobile(input.phone);
    if (!phone) {
      throw new BadRequestException('Enter a valid Egyptian mobile number.');
    }
    const defaultType = await this.prisma.patientType.findFirst({
      where: { clinicId: input.clinicId, code: 'normal' },
      select: { id: true },
    });
    if (!defaultType) {
      throw new NotFoundException('The default patient type is missing for this clinic.');
    }
    const taken = await this.prisma.patient.findUnique({
      where: { clinicId_phone: { clinicId: input.clinicId, phone } },
      select: { id: true },
    });
    if (taken) {
      throw new ConflictException('An account with this phone number already exists.');
    }

    let patient: { id: string; fullName: string; clinicId: string };
    try {
      patient = await this.prisma.patient.create({
        data: {
          clinicId: input.clinicId,
          patientTypeId: defaultType.id,
          phone,
          fullName: input.fullName.trim(),
          consentWhatsapp: input.consentWhatsapp,
          passwordHash: await hashPassword(input.password),
        },
        select: { id: true, fullName: true, clinicId: true },
      });
    } catch (err) {
      // Two sign-ups with the same phone at once: the unique index refuses the second one.
      if ((err as { code?: string }).code === 'P2002') {
        throw new ConflictException('An account with this phone number already exists.');
      }
      throw err;
    }

    const session = await this.issueSession({
      clinicId: patient.clinicId,
      subjectType: 'patient',
      subjectId: patient.id,
    });
    return { session, patient };
  }

  /** Patient login by phone within a clinic. */
  async loginPatient(input: { clinicId: string; phone: string; password: string }) {
    const phone = normalizeEgyptianMobile(input.phone);
    if (!phone) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    const patient = await this.prisma.patient.findUnique({
      where: { clinicId_phone: { clinicId: input.clinicId, phone } },
    });
    if (!patient || !patient.passwordHash || !(await verifyPassword(patient.passwordHash, input.password))) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    const session = await this.issueSession({
      clinicId: patient.clinicId,
      subjectType: 'patient',
      subjectId: patient.id,
    });
    return {
      session,
      patient: {
        id: patient.id,
        fullName: patient.fullName,
        clinicId: patient.clinicId,
        mustChangePassword: patient.mustChangePassword,
      },
    };
  }

  /**
   * A signed-in staff member sets a new password (ziad, 30 Dec, for every staff role). The old one must be right.
   * Other sessions stay open, the same as the patient change (D-212).
   */
  async changeStaffPassword(actor: AuthUser, currentPassword: string, newPassword: string) {
    if (actor.subjectType !== 'staff') {
      throw new ForbiddenException('Only staff can change this password.');
    }
    const user = await this.prisma.user.findFirst({
      where: { id: actor.subjectId, clinicId: actor.clinicId, isActive: true },
    });
    if (!user || !user.passwordHash || !(await verifyPassword(user.passwordHash, currentPassword))) {
      throw new UnauthorizedException('The current password is not right.');
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(newPassword) },
    });
    return { ok: true };
  }

  /** A patient sets a new password. The old one must be right. Clears the must-change flag (D-212). */
  async changePatientPassword(actor: AuthUser, currentPassword: string, newPassword: string) {
    if (actor.subjectType !== 'patient') {
      throw new ForbiddenException('Only patients can change this password.');
    }
    const patient = await this.prisma.patient.findFirst({
      where: { id: actor.subjectId, clinicId: actor.clinicId },
    });
    if (!patient || !patient.passwordHash || !(await verifyPassword(patient.passwordHash, currentPassword))) {
      throw new UnauthorizedException('The current password is not right.');
    }
    await this.prisma.patient.update({
      where: { id: patient.id },
      data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false },
    });
    return { ok: true };
  }

  /**
   * Exchanges a refresh token for a new pair. The old token is revoked at once.
   * Presenting a token that was already rotated means it was copied, so every
   * session of that subject is ended.
   */
  async refresh(refreshToken: string | undefined): Promise<Session> {
    if (!refreshToken) {
      throw new UnauthorizedException(SESSION_ENDED);
    }

    const record = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(refreshToken) },
    });
    if (!record) {
      throw new UnauthorizedException(SESSION_ENDED);
    }

    const now = new Date();
    if (record.revokedAt) {
      await this.revokeAllForSubject(record.subjectType, record.subjectId, now);
      throw new UnauthorizedException(SESSION_ENDED);
    }
    if (record.expiresAt.getTime() <= now.getTime()) {
      throw new UnauthorizedException(SESSION_ENDED);
    }

    // Revoke only if still active. If a concurrent request got there first, treat it as reuse.
    const rotated = await this.prisma.refreshToken.updateMany({
      where: { id: record.id, revokedAt: null },
      data: { revokedAt: now },
    });
    if (rotated.count === 0) {
      await this.revokeAllForSubject(record.subjectType, record.subjectId, now);
      throw new UnauthorizedException(SESSION_ENDED);
    }

    const subject = await this.loadActiveSubject(record.clinicId, record.subjectType, record.subjectId);
    return this.issueSession(subject);
  }

  /** Revokes the presented refresh token. Safe to call without one. */
  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) {
      return;
    }
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashRefreshToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Display name of the signed-in subject, shown in the patient header. Scoped to the subject's clinic. */
  async displayName(user: AuthUser): Promise<string> {
    if (user.subjectType === 'patient') {
      const patient = await this.prisma.patient.findFirst({
        where: { id: user.subjectId, clinicId: user.clinicId },
        select: { fullName: true },
      });
      return patient?.fullName ?? '';
    }
    const staff = await this.prisma.user.findFirst({
      where: { id: user.subjectId, clinicId: user.clinicId },
      select: { fullName: true },
    });
    return staff?.fullName ?? '';
  }

  /** Whether a signed-in patient must choose a new password before using the site (D-212). Staff are never asked. */
  async mustChangePassword(user: AuthUser): Promise<boolean> {
    if (user.subjectType !== 'patient') {
      return false;
    }
    const patient = await this.prisma.patient.findFirst({
      where: { id: user.subjectId, clinicId: user.clinicId },
      select: { mustChangePassword: true },
    });
    return patient?.mustChangePassword ?? false;
  }

  private async issueSession(subject: SubjectRef): Promise<Session> {
    const payload: AccessTokenPayload = {
      sub: subject.subjectId,
      clinicId: subject.clinicId,
      subjectType: subject.subjectType,
      role: subject.role,
    };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    });

    const refreshToken = generateRefreshToken();
    await this.prisma.refreshToken.create({
      data: {
        clinicId: subject.clinicId,
        subjectType: subject.subjectType,
        subjectId: subject.subjectId,
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    });

    return { accessToken, refreshToken };
  }

  private async loadActiveSubject(
    clinicId: string,
    subjectType: SubjectType,
    subjectId: string,
  ): Promise<SubjectRef> {
    if (subjectType === 'staff') {
      const user = await this.prisma.user.findUnique({ where: { id: subjectId } });
      if (!user || !user.isActive) {
        throw new UnauthorizedException(SESSION_ENDED);
      }
      return { clinicId, subjectType, subjectId, role: user.role };
    }

    const patient = await this.prisma.patient.findUnique({ where: { id: subjectId } });
    if (!patient) {
      throw new UnauthorizedException(SESSION_ENDED);
    }
    return { clinicId, subjectType, subjectId };
  }

  /** Ends every session of one subject at once. Used when an account is disabled or its password is reset. */
  async endSessions(subjectType: SubjectType, subjectId: string): Promise<void> {
    await this.revokeAllForSubject(subjectType, subjectId, new Date());
  }

  private async revokeAllForSubject(subjectType: SubjectType, subjectId: string, now: Date): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { subjectType, subjectId, revokedAt: null },
      data: { revokedAt: now },
    });
  }
}
