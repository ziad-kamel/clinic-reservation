import { validateEnv } from './env.validation';

const valid = {
  DATABASE_URL: 'postgresql://postgres:secret@localhost:5433/clinic',
  PATIENT_APP_URL: 'http://localhost:3000',
  DASHBOARD_APP_URL: 'http://localhost:3001',
};

describe('validateEnv', () => {
  it('accepts a complete configuration and applies defaults', () => {
    const env = validateEnv({ ...valid });
    expect(env.PORT).toBe(4000);
    expect(env.CLINIC_TIMEZONE).toBe('Africa/Cairo');
  });

  it('converts PORT from a string', () => {
    expect(validateEnv({ ...valid, PORT: '4100' }).PORT).toBe(4100);
  });

  it('rejects a missing database URL', () => {
    expect(() => validateEnv({ ...valid, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/);
  });

  it('rejects a missing frontend URL', () => {
    expect(() => validateEnv({ ...valid, PATIENT_APP_URL: undefined })).toThrow(/PATIENT_APP_URL/);
  });

  it('rejects an out-of-range port', () => {
    expect(() => validateEnv({ ...valid, PORT: '70000' })).toThrow(/PORT/);
  });
});
