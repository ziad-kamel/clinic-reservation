import { createHash, randomBytes } from 'crypto';

/** A random opaque refresh token, sent to the client once. */
export function generateRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Only the SHA-256 hash of a refresh token is stored. */
export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
