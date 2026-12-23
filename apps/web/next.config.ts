import type { NextConfig } from 'next';

const withBundleAnalyzer =
  process.env.ANALYZE === 'true'
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('@next/bundle-analyzer')({ enabled: true })
    : (config: NextConfig) => config;

/**
 * Content-Security-Policy.
 *
 * `script-src` keeps 'unsafe-inline' on purpose: a nonce-based policy in the
 * App Router requires generating the nonce in middleware, which opts every
 * route out of static rendering — a heavy price on a mostly-static site. The
 * rules that actually stop a stolen token from leaving the page are the ones
 * below it: `connect-src` pins outbound requests to this origin and our own
 * API, `form-action` stops a planted form from posting elsewhere, `base-uri`
 * blocks <base> hijacking, and `object-src 'none'` kills plugin injection.
 */
function contentSecurityPolicy(): string {
  const origin = (value: string | undefined): string[] => {
    if (!value) return [];
    try {
      return [new URL(value).origin];
    } catch {
      return [];
    }
  };

  const apiOrigins = origin(process.env.NEXT_PUBLIC_API_URL);
  const wsOrigins = origin(process.env.NEXT_PUBLIC_WS_URL);
  const httpOrigins = [...new Set([...apiOrigins, ...wsOrigins])];
  // socket.io upgrades to wss:// on the same host it was given over https.
  const socketOrigins = httpOrigins.map((o) => o.replace(/^http/, 'ws'));

  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://images.unsplash.com https://res.cloudinary.com",
    "font-src 'self' data:",
    `connect-src 'self' ${[...httpOrigins, ...socketOrigins].join(' ')}`.trim(),
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  productionBrowserSourceMaps: false,

  // NOTE: every <img> in this app is a plain HTML tag (not next/image),
  // so `images.remotePatterns` would be dead config. Add it back together
  // with the next/image migration when that lands.

  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion', 'sonner'],
  },

  async headers() {
    const securityHeaders = [
      { key: 'Content-Security-Policy', value: contentSecurityPolicy() },
      {
        key: 'Strict-Transport-Security',
        value: 'max-age=63072000; includeSubDomains; preload',
      },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=(self), interest-cohort=()',
      },
    ];
    return [{ source: '/(.*)', headers: securityHeaders }];
  },
};

export default withBundleAnalyzer(nextConfig);
