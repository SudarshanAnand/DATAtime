import type { NextConfig } from 'next';

const isStaticExport = process.env.NEXT_OUTPUT_EXPORT === '1';

const nextConfig: NextConfig = isStaticExport
  ? {
      output: 'export',
      trailingSlash: true,
      images: { unoptimized: true },
    }
  : {
      async rewrites() {
        return [{ source: '/api/:path*', destination: 'http://127.0.0.1:8787/api/:path*' }];
      },
    };

export default nextConfig;
