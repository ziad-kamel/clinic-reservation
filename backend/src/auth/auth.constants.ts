import type { IncomingHttpHeaders } from 'http';
import type { SubjectType } from './auth.types';

/**
 * The frontend says which session it uses on every request. Cookies are scoped to the host and ignore
 * the port, so the patient app and the staff dashboard cannot share cookie names (D-181).
 */
export const SESSION_TYPE_HEADER = 'x-session-type';

export function accessCookieName(subjectType: SubjectType): string {
  return `${subjectType}_access_token`;
}

export function refreshCookieName(subjectType: SubjectType): string {
  return `${subjectType}_refresh_token`;
}

/**
 * View-as (ziad, 30 Dec). Only a chef-admin token may name a role in this header. The request then runs with
 * that role's rights, so every @Roles check and every role rule sees it. Audit rows keep the real user id.
 */
export const VIEW_AS_HEADER = 'x-view-as-role';
export const VIEWABLE_ROLES = ['super_admin', 'manager', 'doctor', 'staff', 'marketer', 'lab'] as const;

/** The session type from the X-Session-Type header, or undefined when it is missing or unknown. */
export function sessionTypeOf(headers: IncomingHttpHeaders): SubjectType | undefined {
  const value = headers[SESSION_TYPE_HEADER];
  return value === 'patient' || value === 'staff' ? value : undefined;
}

/**
 * The refresh cookie is sent only to the auth routes. When the browser reaches the API through a path prefix
 * (API_PATH_PREFIX, for example "/api" behind the frontend's proxy), the auth routes sit under that prefix too.
 */
export function refreshCookiePath(pathPrefix: string): string {
  return `${pathPrefix}/auth`;
}

/** Access tokens last 15 minutes; refresh tokens 30 days (D-102). */
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';
