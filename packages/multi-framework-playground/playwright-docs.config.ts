import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'

const docsURL = process.env.PLAYGROUND_DOCS_URL
const baseURL = docsURL ?? 'http://127.0.0.1:4331/'
// Avoid VitePress's per-request Brotli compression in CI, where each test starts with a cold cache.
const previewCommand = process.env.CI ? 'pnpm -F docs exec vite preview' : 'pnpm -F docs preview'

export default defineConfig({
  testDir: './test-docs',
  grepInvert: process.env.PLAYGROUND_FULL_EXAMPLES === '1' ? undefined : /@full-example\b/,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { baseURL, browserName: 'chromium' },
  webServer: docsURL
    ? undefined
    : {
        command: `${previewCommand} --host 127.0.0.1 --port 4331 --strictPort`,
        cwd: fileURLToPath(new URL('../..', import.meta.url)),
        url: baseURL,
      },
})
