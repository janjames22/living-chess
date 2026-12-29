import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Only the bot's worker uses it, so Vite finds it late and reloads the page in the middle of a game
  optimizeDeps: { include: ['js-chess-engine'] },
  test: {
    // The phone tests in e2e/ belong to Playwright: npm run e2e
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
