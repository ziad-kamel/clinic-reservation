// Dev only: a phone or another laptop on the home Wi-Fi opens the two apps by their LAN address,
// for example http://192.168.1.113:3000 (patient) or http://192.168.1.113:3001 (dashboard).
// main.ts uses this only when NODE_ENV is not "production", so production CORS stays the two configured URLs.
const LAN_DEV_ORIGIN =
  /^https?:\/\/(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}):(3000|3001)$/;

export function isLanDevOrigin(origin: string): boolean {
  return LAN_DEV_ORIGIN.test(origin);
}
