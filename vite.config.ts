import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

const BACKGROUND = '#1e1b2e' // --background in src/index.css

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    // Lets a phone install the built app and open it with no internet
    VitePWA({
      // The Android app already has every file inside. A saved copy would hide the next update
      disable: mode === 'android',
      // A new version is fetched quietly and shows the next time the game is opened.
      // Don't import `virtual:pwa-register`: that would reload the page in the middle of a game
      registerType: 'autoUpdate',
      manifest: {
        name: 'Living Chess',
        short_name: 'Living Chess',
        description: 'Chess where every piece is a living character.',
        theme_color: BACKGROUND,
        background_color: BACKGROUND,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          // Android cuts this one to a circle or another shape
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      includeManifestIcons: false, // the pattern below already has them
      workbox: {
        // Everything the game needs. The plugin leaves pictures and sounds out by default
        globPatterns: ['**/*.{js,css,html,svg,png,webp,json,mp3,ogg,woff2}'],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
      },
    }),
  ],
  test: {
    // The phone tests in e2e/ belong to Playwright: npm run e2e
    include: ['src/**/*.test.{ts,tsx}'],
  },
}))
