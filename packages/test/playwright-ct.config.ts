import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/experimental-ct-vue'
import vue from '@vitejs/plugin-vue'
import vuejsx from '@vitejs/plugin-vue-jsx'

process.env.NODE_ENV = 'development'

const componentsEntry = fileURLToPath(new URL('../components/src/index.ts', import.meta.url))
const chatEntry = fileURLToPath(new URL('../chat/src/index.ts', import.meta.url))

const sourceAliases = [
  { find: /^@opentiny\/tiny-robot(?:\/dist\/style\.css)?$/, replacement: componentsEntry },
  { find: /^@opentiny\/tiny-robot-chat(?:\/dist\/style\.css)?$/, replacement: chatEntry },
  {
    find: /^@opentiny\/tiny-robot-kit$/,
    replacement: fileURLToPath(new URL('../kit/src/index.ts', import.meta.url)),
  },
]

export function componentTestConfig(mode: 'source' | 'dist') {
  const resultsDirectory = mode === 'source' ? 'component' : 'dist/ct'

  return defineConfig({
    testDir: './component',
    testMatch: '**/*.spec.ts',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 4 : undefined,
    reporter: [['html', { open: 'never', outputFolder: `${resultsDirectory}/playwright-report` }]],
    outputDir: `${resultsDirectory}/test-results`,
    use: {
      ctPort: mode === 'source' ? 3100 : 3101,
      ctCacheDir: `playwright/.cache/${mode}`,
      ctViteConfig: {
        mode: 'development',
        plugins: [vue(), vuejsx()],
        resolve: {
          alias: mode === 'source' ? sourceAliases : [],
        },
      },
      trace: 'on-first-retry',
      screenshot: 'only-on-failure',
      video: 'retain-on-failure',
    },
    projects: [
      { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
      ...(mode === 'source'
        ? ['chat', 'components'].map((name) => ({
            name: `chromium-${name}-internal`,
            testDir: `../${name}/tests/component`,
            use: { ...devices['Desktop Chrome'] },
          }))
        : []),
    ],
  })
}

export default componentTestConfig('source')
