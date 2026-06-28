import path from 'path'
import { fileURLToPath } from 'url'
import withPwaInit from '@ducanh2912/next-pwa'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: {
    root: __dirname,
  },

  // Allow LAN/phone access during development (Next.js 16+)
  // Without this, non-localhost hosts are blocked from HMR by default.
  allowedDevOrigins: ['192.168.1.40', 'localhost', '127.0.0.1'],

  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
}

const withPwa = withPwaInit({
  dest: 'public',
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: true,
  disable: process.env.NODE_ENV === 'development',
  workboxOptions: {
    navigateFallback: '/',
    navigateFallbackDenylist: [/^\/api\//],
    runtimeCaching: [
      {
        urlPattern: /\.(?:png|jpg|jpeg|svg|webp|ico)$/,
        handler: 'CacheFirst',
        options: {
          cacheName: 'images',
          expiration: { maxEntries: 100, maxAgeSeconds: 30 * 24 * 60 * 60 },
        },
      },
      {
        urlPattern: /\/api\/memories/,
        handler: 'NetworkFirst',
        options: { cacheName: 'api-memories', networkTimeoutSeconds: 4 },
      },
      {
        urlPattern: /\/api\/settings/,
        handler: 'NetworkFirst',
        options: { cacheName: 'api-settings', networkTimeoutSeconds: 4 },
      },
    ],
  },
})

export default withPwa(nextConfig)
