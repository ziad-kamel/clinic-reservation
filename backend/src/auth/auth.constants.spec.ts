import { refreshCookiePath } from './auth.constants';

describe('refreshCookiePath', () => {
  it('is /auth when the API is called directly', () => {
    expect(refreshCookiePath('')).toBe('/auth');
  });

  it('sits under the prefix when the API is proxied', () => {
    expect(refreshCookiePath('/api')).toBe('/api/auth');
  });
});
