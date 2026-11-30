export const ACCESS_TOKEN_COOKIE = 'access_token';
export const REFRESH_TOKEN_COOKIE = 'refresh_token';

/** The refresh cookie is sent only to the auth routes. */
export const REFRESH_COOKIE_PATH = '/auth';

/** Access tokens last 15 minutes; refresh tokens 30 days (D-102). */
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';
