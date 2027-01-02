import { checkVercelRegistries } from './libro/core/src/registry-config.ts'

checkVercelRegistries(process.env)

/** @type {import('next').NextConfig} */
const nextConfig = {
  cacheComponents: true,
  // Let a first-time reader paint the article without a stylesheet round trip.
  experimental: { inlineCss: true },
  async headers() {
    return [
      {
        source: '/openship/source.tar.gz',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
        ],
      },
    ]
  },
};
export default nextConfig;
