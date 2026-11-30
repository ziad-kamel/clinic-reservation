import { generateTemporaryPassword, TEMPORARY_PASSWORD_LENGTH } from './temporary-password';

describe('generateTemporaryPassword', () => {
  it('is long enough for the password rule and avoids easily confused characters', () => {
    const password = generateTemporaryPassword();
    expect(password).toHaveLength(TEMPORARY_PASSWORD_LENGTH);
    expect(TEMPORARY_PASSWORD_LENGTH).toBeGreaterThanOrEqual(12);
    expect(password).toMatch(/^[A-HJ-NP-Za-km-z2-9]+$/);
  });

  it('gives a different password each time', () => {
    const passwords = new Set(Array.from({ length: 50 }, () => generateTemporaryPassword()));
    expect(passwords.size).toBe(50);
  });
});
