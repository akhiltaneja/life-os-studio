/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return [
      { source: "/", destination: "/studio/index.html" },
      { source: "/favicon.svg", destination: "/studio/favicon.svg" },
      { source: "/studio-workspace-preview.webp", destination: "/studio/studio-workspace-preview.webp" },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
      // These tools render inside Studio on the same origin. Other pages and
      // APIs keep the default DENY policy.
      ...["/finance/:path*", "/coffee"].map(source => ({
        source,
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        ],
      })),
    ];
  },
};

export default nextConfig;
