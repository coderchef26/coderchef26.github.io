import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @azmr/db transitively references better-sqlite3 (native); keep it out of the bundle.
  // react-pdf renders resumes in route handlers only; load it from node_modules.
  serverExternalPackages: ["better-sqlite3", "@react-pdf/renderer"],
  // The resume PDF font files are read from disk at runtime; ship them.
  outputFileTracingIncludes: {
    "/resume/**": ["./src/lib/resume/fonts/**"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "via.placeholder.com" },
    ],
  },
  // Next 16 builds with Turbopack by default. The old webpack `fs: false`
  // client fallback was removed: no client code imports `fs`.
  turbopack: {},
  // The Atlas console was renamed Azmara (31 Dec 2026); keep old links working.
  async redirects() {
    return [{ source: "/atlas", destination: "/azmara", permanent: true }];
  },
};

export default nextConfig;
