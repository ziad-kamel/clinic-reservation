import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Dev only: lets a phone on the home Wi-Fi (192.168.x.x) load the dev server.
  allowedDevOrigins: ['192.168.*.*'],
  // Production: the browser calls the API on this same site under /api, and Next.js passes each call on to the
  // API server (BACKEND_URL, read at build time). Session cookies then stay on this site.
  // Without BACKEND_URL (local development) there is no rewrite, and the app calls NEXT_PUBLIC_API_URL directly.
  async rewrites() {
    const backend = process.env.BACKEND_URL?.replace(/\/$/, '');
    if (!backend) return [];
    return [{ source: '/api/:path*', destination: `${backend}/:path*` }];
  },
};

export default withNextIntl(nextConfig);
