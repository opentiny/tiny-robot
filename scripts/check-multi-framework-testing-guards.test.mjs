import assert from 'node:assert/strict'
import test from 'node:test'
import { checkImportBoundaries, checkMultiFrameworkSpecContent } from './check-multi-framework-testing-guards.mjs'

test('checkImportBoundaries rejects framework leakage and relative src imports', () => {
  assert.ok(checkImportBoundaries("import { ref } from 'vue'", 'packages/core/src/a.ts').length > 0)
  assert.ok(checkImportBoundaries("import { ref } from 'vue'", 'packages/react/src/a.tsx').length > 0)
  assert.ok(checkImportBoundaries("import 'zone.js'", 'packages/angular/src/a.ts').length > 0)
  assert.ok(
    checkImportBoundaries(
      "import { X } from '../../../components/src/welcome/index.vue'",
      'packages/demos/vue-demo/src/App.vue',
    ).length > 0,
  )

  assert.deepEqual(
    checkImportBoundaries(
      "import { resolveOverlayTarget } from '@opentiny/tiny-robot-core'",
      'packages/react/src/a.tsx',
    ),
    [],
  )
})

test('checkMultiFrameworkSpecContent enforces contract rules and allows compliant specs', () => {
  const compliant = `
    import { expect, test } from '@playwright/test'
    import { attachPageErrorGuard } from './helpers/harness'

    test('works identically', async ({ page }) => {
      const errors = attachPageErrorGuard(page)
      await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible()
      errors.assertNoPageErrors()
    })
  `
  assert.deepEqual(checkMultiFrameworkSpecContent(compliant, 'packages/test/multi-framework/ok.e2e.spec.ts'), [])

  const bad = `
    test.only('bad spec', async ({ page }, testInfo) => {
      if (testInfo.project.name === 'angular') {
        await page.waitForTimeout(300)
      }
      await page.locator('.tr-button').click()
    })
  `
  const violations = checkMultiFrameworkSpecContent(bad, 'packages/test/multi-framework/bad.e2e.spec.ts')
  assert.ok(violations.some((v) => v.includes('.only()')))
  assert.ok(violations.some((v) => v.includes('waitForTimeout')))
  assert.ok(violations.some((v) => v.includes('.tr-*')))
  assert.ok(violations.some((v) => v.includes('must not branch by framework')))
  assert.ok(violations.some((v) => v.includes('pageerror')))
})
