import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// The API is on the same address as the app (the dev server forwards /api; in production the web server does), so the
// sign-in cookie is a first-party cookie and no CORS setup is needed.
const API = process.env.VITE_API_PROXY ?? 'http://localhost:4000';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5173, proxy: { '/api': { target: API, changeOrigin: false } } },
  preview: { port: 4173, proxy: { '/api': { target: API, changeOrigin: false } } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt', // show "new version available" instead of reloading under the user
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Driving School',
        short_name: 'DrivingSchool',
        description: 'Run your driving school: enquiries, learners, lessons, licences and fees.',
        theme_color: '#1d4ed8',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // the app shell works offline; the API is never served from the shell
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // what an instructor needs on the road: today's schedule and a learner's progress, newest first, cached for offline
            urlPattern: ({ url }) =>
              /^\/api\/v1\/t\/[^/]+\/(lessons|scheduling\/day|learners\/[^/]+\/progress|me)(\/|\?|$)/.test(
                url.pathname + url.search,
              ),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-live',
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 60, maxAgeSeconds: 24 * 3600 },
            },
          },
          {
            // things that rarely change
            urlPattern: ({ url }) =>
              /^\/api\/v1\/t\/[^/]+\/(courses|skills|questions)(\/|\?|$)/.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'api-reference',
              expiration: { maxEntries: 40, maxAgeSeconds: 7 * 24 * 3600 },
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    css: false,
  },
});
