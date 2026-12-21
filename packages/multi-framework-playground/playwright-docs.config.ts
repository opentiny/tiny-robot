import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'

const docsURL = process.env.PLAYGROUND_DOCS_URL
const baseURL = docsURL ?? 'http://127.0.0.1:4331/'

export default defineConfig({
  testDir: './test-docs',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { baseURL, browserName: 'chromium' },
  webServer: docsURL
    ? undefined
    : {
        command: 'pnpm -F docs preview --host 127.0.0.1 --port 4331 --strictPort',
        cwd: fileURLToPath(new URL('../..', import.meta.url)),
        url: baseURL,
      },
})
