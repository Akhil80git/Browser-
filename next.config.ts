import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  images: {
    unoptimized: true,
  },
  // Allow cross-origin preview frames cleanly during development (**. matches multi-level subdomains)
  allowedDevOrigins: [
    '**.run.app',
    '*.run.app',
    '**.asia-southeast1.run.app',
    'ais-dev-c7lg5obmrw6fwjiatm3kwd-469027802099.asia-southeast1.run.app',
    'ais-pre-c7lg5obmrw6fwjiatm3kwd-469027802099.asia-southeast1.run.app',
    'localhost',
    '127.0.0.1',
  ],
};

export default nextConfig;
