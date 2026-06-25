import type { NextConfig } from 'next';

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000/api';
const backendOrigin = (() => {
  try {
    return new URL(apiUrl.replace(/\/api\/?$/, '')).origin;
  } catch {
    return 'http://localhost:5000';
  }
})();
const backendUrl = new URL(backendOrigin);

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: process.env.NODE_ENV !== 'production',
    remotePatterns: [
      // File upload backend (avatar, thumbnail course, attachment submission)
      {
        protocol: backendUrl.protocol.replace(':', '') as 'http' | 'https',
        hostname: backendUrl.hostname,
        port: backendUrl.port || undefined,
        pathname: '/uploads/**',
      },
      // Avatar Google (saat user login/register via Google)
      { protocol: 'https', hostname: 'lh3.googleusercontent.com', pathname: '/**' },
      { protocol: 'https', hostname: 'lh4.googleusercontent.com', pathname: '/**' },
      { protocol: 'https', hostname: 'lh5.googleusercontent.com', pathname: '/**' },
      { protocol: 'https', hostname: 'lh6.googleusercontent.com', pathname: '/**' },
    ],
  },
  async redirects() {
    return [
      // Legacy plural → canonical singular path untuk course detail
      { source: '/courses/:id', destination: '/course/:id', permanent: false },
      {
        source: '/courses/:id/lessons/:lessonId',
        destination: '/course/:id/lesson/:lessonId',
        permanent: false,
      },
      {
        source: '/course/:id/lessons/:lessonId',
        destination: '/course/:id/lesson/:lessonId',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
