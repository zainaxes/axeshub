import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "pub-2d74ef5720014a50b17f3a9a5cf2be0a.r2.dev",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "*.r2.dev",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "*.cloudflarestorage.com",
        pathname: "/**",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/index.htm", destination: "/", permanent: true },
      { source: "/instructions.html", destination: "/", permanent: true },
      { source: "/features.html", destination: "/features", permanent: true },
      { source: "/project.html", destination: "/features", permanent: true },
      { source: "/architecture.html", destination: "/architecture", permanent: true },
      { source: "/service.html", destination: "/architecture", permanent: true },
      { source: "/pricing.html", destination: "/pricing", permanent: true },
      { source: "/product.html", destination: "/pricing", permanent: true },
      { source: "/product", destination: "/pricing", permanent: true },
      { source: "/about.html", destination: "/about", permanent: true },
      { source: "/contact.html", destination: "/contact", permanent: true },
      { source: "/blog.html", destination: "/blog", permanent: true },
      { source: "/login.html", destination: "/login", permanent: true },
      { source: "/privacy.html", destination: "/privacy", permanent: true },
      { source: "/terms.html", destination: "/terms", permanent: true },
    ];
  },
  async rewrites() {
    return {
      afterFiles: [
        { source: "/", destination: "/site/index.html" },
        { source: "/features", destination: "/site/features.html" },
        { source: "/architecture", destination: "/site/architecture.html" },
        { source: "/pricing", destination: "/site/pricing.html" },
        { source: "/about", destination: "/site/about.html" },
        { source: "/contact", destination: "/site/contact.html" },
        { source: "/blog", destination: "/site/blog.html" },
        { source: "/privacy", destination: "/site/privacy.html" },
        { source: "/terms", destination: "/site/terms.html" },
        { source: "/work/command-os", destination: "/site/work/flowgrid.html" },
        { source: "/work/axes-builder", destination: "/site/work/uxora.html" },
        { source: "/work/storefront-engine", destination: "/site/work/e-m-dsgn.html" },
        { source: "/work/:slug", destination: "/site/work/:slug.html" },
        { source: "/blog/:slug", destination: "/site/blog/:slug.html" },
      ],
    };
  },
};

export default nextConfig;
