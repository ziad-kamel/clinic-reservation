/**
 * Egyptian mobile numbers: 01 followed by 0, 1, 2 or 5, then 8 digits (D-151).
 * Accepts 01XXXXXXXXX, +201XXXXXXXXX, 201XXXXXXXXX and 00201XXXXXXXXX, with optional spaces, dashes or brackets.
 * Returns the stored form, +201XXXXXXXXX, or null when the number is not an Egyptian mobile.
 */
export function normalizeEgyptianMobile(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, '');
  const match = /^(?:\+|00)?20(1[0125]\d{8})$/.exec(digits) ?? /^0?(1[0125]\d{8})$/.exec(digits);
  return match ? `+20${match[1]}` : null;
}
