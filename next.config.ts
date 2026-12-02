import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'export',   // Static export → Vercel handles it perfectly
  trailingSlash: true,
  env: {
    SUPABASE_URL: process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
  },
};

export default nextConfig;
