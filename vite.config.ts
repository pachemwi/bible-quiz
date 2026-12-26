import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

// Installable web app (PWA) for Android and iPhone.
// The service worker stores every app file on first visit so the app works
// fully offline afterwards (spec §14.1). Capacitor can wrap the same build later.
export default defineConfig({
  plugins: [
    preact(),
    VitePWA({
      registerType: 'prompt', // never reload mid-game; ask the teacher first
      injectRegister: false,
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      manifest: {
        name: 'Know Your Bible',
        short_name: 'Know Your Bible',
        description: 'Bible questions for Sunday school, with or without internet.',
        lang: 'en',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#f7f5f0',
        theme_color: '#1f3a5f',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache everything the app needs, including the question bank JSON and pictures.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webp,json,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: 'index.html',
      },
    }),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev'),
  },
  base: './',
  build: {
    target: 'es2020',
    outDir: 'dist',
  },
});
