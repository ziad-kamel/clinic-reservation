import { randomInt } from 'node:crypto';

export const TEMPORARY_PASSWORD_LENGTH = 12;

// Leaves out easily confused characters (0/O, 1/l/I), so the password can be read out loud.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

/** A random password that staff hand to the account holder once. Shown only at creation or reset. */
export function generateTemporaryPassword(): string {
  let password = '';
  for (let i = 0; i < TEMPORARY_PASSWORD_LENGTH; i++) {
    password += ALPHABET[randomInt(ALPHABET.length)];
  }
  return password;
}
