import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  poweredByHeader: false,

  allowedDevOrigins: ['vos-sync-local', 'vertex-dev', '100.114.249.96', '100.85.88.114', '100.77.171.59', 'desktop-1al8ql9.tail054015.ts.net', 'msi-lo.tail054015.ts.net', '100.99.36.91', 'msi-lo', 'ubuntuserver1', 'ubuntuserver1.tail054015.ts.net'],
  // allowedDevOrigins:['vos-sync-local','vertex-dev','100.114.249.96','100.85.88.114','100.77.171.59','desktop-1al8ql9.ta>
  
  // cacheComponents: true,
  experimental: {
    agentUpgrade: 'security',
    staleTimes: {
      dynamic: 0,
      static: 180,
    },
    serverActions: {
      bodySizeLimit: '12mb',
    },
  },

  async redirects() {
    return [
      {
        source: "/vos-sync/vos-admin/:path*",
        destination: "/linkbridge/admin/:path*",
        permanent: false,
      },
      {
        source: "/vos-sync/:path*",
        destination: "/linkbridge/:path*",
        permanent: false,
      },
      {
        source: "/linkbridge/vos-admin/:path*",
        destination: "/linkbridge/admin/:path*",
        permanent: false,
      },
      {
        source: "/client",
        destination: "/linkbridge/client/dashboard",
        permanent: false,
      },
      {
        source: "/client/:path*",
        destination: "/linkbridge/client/:path*",
        permanent: false,
      },
      {
        source: "/linkbridge/client",
        destination: "/linkbridge/client/dashboard",
        permanent: false,
      },
      {
        source: "/public/client/:path*",
        destination: "/linkbridge/public/client/:path*",
        permanent: false,
      },
    ];
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains; preload",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=(self)",
          },
          {
            key: "Content-Security-Policy",
            value:
              process.env.NODE_ENV === "production"
                ? "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data: https:; connect-src 'self' https: wss:; frame-src 'self' https://challenges.cloudflare.com; frame-ancestors 'self';"
                : "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data: https:; connect-src 'self' https: wss: ws:; frame-src 'self' https://challenges.cloudflare.com; frame-ancestors 'self';",
          },
        ],
      },
      {
        source: "/illustrations/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/:asset([^/]+\\.(?:png|jpg|jpeg|gif|webp|avif|svg|ico|woff|woff2))",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/pdf.worker.min.mjs",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
