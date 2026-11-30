import type { Request } from 'express';
import type { UserRole } from '../generated/prisma/client';

export type SubjectType = 'staff' | 'patient';

/** The signed-in subject, set by JwtAuthGuard. clinicId scopes every query. */
export interface AuthUser {
  subjectType: SubjectType;
  subjectId: string;
  clinicId: string;
  /** Staff only. Patients have no role. */
  role?: UserRole;
}

/** Access token payload. */
export interface AccessTokenPayload {
  sub: string;
  clinicId: string;
  subjectType: SubjectType;
  role?: UserRole;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
  cookies: Record<string, string>;
}
