import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'export',   // Static export → Vercel handles it perfectly
  trailingSlash: true,
};

export default nextConfig;
