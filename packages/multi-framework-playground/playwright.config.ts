import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'

const production = process.env.PLAYGROUND_TEST_MODE === 'production'
const baseURL = 'http://127.0.0.1:4321/'

export default defineConfig({
  testDir: './test',
  testMatch: '**/*.spec.ts',
  use: { baseURL, browserName: 'chromium' },
  webServer: {
    command: production ? 'pnpm build && pnpm preview --port 4321' : 'pnpm dev --port 4321',
    cwd: fileURLToPath(new URL('.', import.meta.url)),
    url: baseURL,
    // Workspace dev builds the component packages before Vite starts listening.
    timeout: !production && process.env.PLAYGROUND_USE_WORKSPACE === 'true' ? 180_000 : 60_000,
    reuseExistingServer: false,
  },
})
