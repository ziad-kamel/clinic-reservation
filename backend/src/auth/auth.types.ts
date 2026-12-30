import type { Request } from 'express';
import type { UserRole } from '../generated/prisma/client';

export type SubjectType = 'staff' | 'patient';

/** The signed-in subject, set by JwtAuthGuard. clinicId scopes every query. */
export interface AuthUser {
  subjectType: SubjectType;
  subjectId: string;
  clinicId: string;
  /** Staff only. Patients have no role. With view-as this is the role the request runs as. */
  role?: UserRole;
  /** Staff only. The role in the token, which differs from role only for a chef-admin viewing as another role. */
  actualRole?: UserRole;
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
