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
      // Pendant photos are submitted as base64 data URLs (up to 4, resized
      // client-side to ~150-250KB each) — comfortably under this, well
      // above the 1MB default.
      bodySizeLimit: '8mb',
    },
  },
};

export default nextConfig;
