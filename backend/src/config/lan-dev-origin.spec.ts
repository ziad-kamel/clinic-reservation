import { isLanDevOrigin } from './lan-dev-origin';

describe('isLanDevOrigin', () => {
  it.each([
    'http://192.168.1.113:3000',
    'http://192.168.1.113:3001',
    'http://10.0.0.5:3000',
    'http://172.16.0.9:3001',
    'http://172.31.255.1:3000',
  ])('allows the home-network dev app origin %s', (origin) => {
    expect(isLanDevOrigin(origin)).toBe(true);
  });

  it.each([
    'https://evil.example.com',
    'http://192.168.1.113:4000',
    'http://172.32.0.1:3000',
    'http://8.8.8.8:3000',
    'http://192.168.1.113:3000.evil.com',
    'http://localhost:3000',
  ])('rejects %s', (origin) => {
    expect(isLanDevOrigin(origin)).toBe(false);
  });
});
