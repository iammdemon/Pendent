import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      }
    ],
  },
  experimental: {
    serverActions: {
      // Pendant photos (4 x ~150-250KB) plus an optional uploaded music
      // file (up to 6MB raw, ~8MB as base64) can approach ~10MB combined —
      // this leaves comfortable headroom above the 1MB default.
      bodySizeLimit: '15mb',
    },
  },
};

export default nextConfig;
