import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './multi-framework',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  retries: 0,
  workers: 3,
  reporter: [['list']],
  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'vue',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://127.0.0.1:4101',
      },
    },
    {
      name: 'react',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://127.0.0.1:4102',
      },
    },
    {
      name: 'angular',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://127.0.0.1:4103',
      },
    },
  ],
  webServer: [
    {
      command: 'pnpm --filter demo-vue-model-selector preview --host 127.0.0.1',
      url: 'http://127.0.0.1:4101',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: 'pnpm --filter demo-react-model-selector preview --host 127.0.0.1',
      url: 'http://127.0.0.1:4102',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: 'node scripts/serve-angular-demo.mjs',
      url: 'http://127.0.0.1:4103',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
})
