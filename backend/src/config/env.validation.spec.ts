import { validateEnv } from './env.validation';

const valid = {
  DATABASE_URL: 'postgresql://postgres:secret@localhost:5433/clinic',
  JWT_ACCESS_SECRET: 'x'.repeat(40),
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

  it('rejects a short access token secret', () => {
    expect(() => validateEnv({ ...valid, JWT_ACCESS_SECRET: 'short' })).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('rejects a missing frontend URL', () => {
    expect(() => validateEnv({ ...valid, PATIENT_APP_URL: undefined })).toThrow(/PATIENT_APP_URL/);
  });

  it('rejects an out-of-range port', () => {
    expect(() => validateEnv({ ...valid, PORT: '70000' })).toThrow(/PORT/);
  });

  it('defaults API_PATH_PREFIX to empty (direct calls, local development)', () => {
    expect(validateEnv({ ...valid }).API_PATH_PREFIX).toBe('');
  });

  it('accepts a single path segment such as /api', () => {
    expect(validateEnv({ ...valid, API_PATH_PREFIX: '/api' }).API_PATH_PREFIX).toBe('/api');
  });

  it('rejects a prefix with a trailing slash or no leading slash', () => {
    expect(() => validateEnv({ ...valid, API_PATH_PREFIX: '/api/' })).toThrow(/API_PATH_PREFIX/);
    expect(() => validateEnv({ ...valid, API_PATH_PREFIX: 'api' })).toThrow(/API_PATH_PREFIX/);
  });
});
