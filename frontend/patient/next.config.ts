import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Dev only: lets a phone on the home Wi-Fi (192.168.x.x) load the dev server.
  allowedDevOrigins: ['192.168.*.*'],
};

export default withNextIntl(nextConfig);
