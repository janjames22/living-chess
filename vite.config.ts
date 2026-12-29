import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // The phone tests in e2e/ belong to Playwright: npm run e2e
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
