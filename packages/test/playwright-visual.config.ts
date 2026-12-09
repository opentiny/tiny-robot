import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const requestedProjects = (process.env.VISUAL_PROJECTS ?? 'vue,react,angular')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean)

const includeVue = requestedProjects.includes('vue')
const includeReact = requestedProjects.includes('react')
const includeAngular = requestedProjects.includes('angular')

const webServers = []
if (includeVue) {
  webServers.push({
    command: 'pnpm --filter demo-vue preview --host 127.0.0.1',
    url: 'http://127.0.0.1:4101',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  })
}
if (includeReact) {
  webServers.push({
    command: 'pnpm --filter demo-react preview --host 127.0.0.1',
    url: 'http://127.0.0.1:4102',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  })
}
if (includeAngular) {
  webServers.push({
    command: 'node scripts/serve-angular-demo.mjs',
    url: 'http://127.0.0.1:4103',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  })
}

export default defineConfig({
  testDir: './visual/specs',
  testMatch: '**/*.visual.spec.ts',
  // Shared baseline path: intentionally omits framework project name and OS platform
  // so Vue, React, and Angular assert against the same canonical visual contract.
  snapshotDir: './visual/baselines',
  snapshotPathTemplate: '{snapshotDir}/{arg}{ext}',
  updateSnapshots: 'none',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 4 : 3,
  outputDir: 'visual/test-results',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'visual/playwright-report' }]],
  use: {
    browserName: 'chromium',
    headless: true,
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  expect: {
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
      threshold: 0.1,
      maxDiffPixels: 0,
      stylePath: path.resolve(__dirname, 'visual/screenshot.css'),
    },
  },
  projects: [
    ...(includeVue
      ? [
          {
            name: 'vue',
            use: {
              baseURL: 'http://127.0.0.1:4101',
            },
          },
        ]
      : []),
    ...(includeReact
      ? [
          {
            name: 'react',
            use: {
              baseURL: 'http://127.0.0.1:4102',
            },
          },
        ]
      : []),
    ...(includeAngular
      ? [
          {
            name: 'angular',
            use: {
              baseURL: 'http://127.0.0.1:4103',
            },
          },
        ]
      : []),
  ],
  webServer: webServers,
})
