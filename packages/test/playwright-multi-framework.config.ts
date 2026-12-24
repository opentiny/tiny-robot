import { defineConfig, devices } from '@playwright/test'

// Remove each spec from this list when its React and Angular scenarios are registered.
const vueBaselineSpecs = [
  '**/layout.e2e.spec.ts',
  '**/layout-aside-toggle.e2e.spec.ts',
  '**/layout-proxy-scrollbar.e2e.spec.ts',
  '**/base-popper.e2e.spec.ts',
  '**/dropdown-menu.e2e.spec.ts',
  '**/action-group.e2e.spec.ts',
  '**/feedback.e2e.spec.ts',
  '**/theme-provider.e2e.spec.ts',
  '**/icon-button.e2e.spec.ts',
  '**/attachments.e2e.spec.ts',
  '**/drag-overlay.e2e.spec.ts',
  '**/sender.e2e.spec.ts',
  '**/action-button.e2e.spec.ts',
  '**/submit-button.e2e.spec.ts',
  '**/clear-button.e2e.spec.ts',
  '**/word-counter.e2e.spec.ts',
  '**/default-action-buttons.e2e.spec.ts',
  '**/upload-button.e2e.spec.ts',
  '**/voice-button.e2e.spec.ts',
]

export default defineConfig({
  testDir: './multi-framework',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 3,
  outputDir: 'multi-framework/test-results',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'multi-framework/playwright-report' }]],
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
      testIgnore: vueBaselineSpecs,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://127.0.0.1:4102',
      },
    },
    {
      name: 'angular',
      testIgnore: vueBaselineSpecs,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://127.0.0.1:4103',
      },
    },
  ],
  webServer: [
    {
      command: 'pnpm --filter demo-vue preview --host 127.0.0.1',
      url: 'http://127.0.0.1:4101',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: 'pnpm --filter demo-react preview --host 127.0.0.1',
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
