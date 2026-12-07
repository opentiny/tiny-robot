import assert from 'node:assert/strict'
import test from 'node:test'
import { checkImportBoundaries, checkMultiFrameworkSpecContent } from './check-multi-framework-testing-guards.mjs'

test('checkImportBoundaries rejects framework leakage, side-effect imports, Vue SFC src blocks, and relative src imports', () => {
  assert.ok(checkImportBoundaries("import { ref } from 'vue'", 'packages/core/src/a.ts').length > 0)
  assert.ok(checkImportBoundaries("import 'vue'\nimport { ok } from './ok'", 'packages/core/src/a.ts').length > 0)
  assert.ok(checkImportBoundaries("import { ref } from 'vue'", 'packages/react/src/a.tsx').length > 0)
  assert.ok(checkImportBoundaries("import 'zone.js'\nimport { x } from './x'", 'packages/angular/src/a.ts').length > 0)
  assert.ok(
    checkImportBoundaries(
      "import '../../../styles/src/tokens/root.css'\nimport { App } from './App'",
      'packages/demos/react-demo/src/main.tsx',
    ).length > 0,
  )
  assert.ok(
    checkImportBoundaries(
      '<style src="../../../styles/src/tokens/root.css"></style>',
      'packages/demos/vue-demo/src/App.vue',
    ).length > 0,
  )
  assert.ok(
    checkImportBoundaries(
      '<script setup src="../../../components/src/welcome/index.ts"></script>',
      'packages/demos/vue-demo/src/App.vue',
    ).length > 0,
  )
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

test('checkMultiFrameworkSpecContent requires harness test fixture and rejects contract violations', () => {
  const compliantWithFixture = `
    import { expect, test } from './helpers/harness'

    test('works identically', async ({ page }) => {
      await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible()
    })
  `
  assert.deepEqual(
    checkMultiFrameworkSpecContent(compliantWithFixture, 'packages/test/multi-framework/ok.e2e.spec.ts'),
    [],
  )

  const partialManualGuard = `
    import { expect, test } from '@playwright/test'
    import { attachPageErrorGuard } from './helpers/harness'

    test('first test guards', async ({ page }) => {
      const guard = attachPageErrorGuard(page)
      guard.assertNoPageErrors()
    })

    test('second test forgets guard', async ({ page }) => {
      await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible()
    })
  `
  assert.ok(
    checkMultiFrameworkSpecContent(partialManualGuard, 'packages/test/multi-framework/partial.e2e.spec.ts').some((v) =>
      v.includes('./helpers/harness'),
    ),
  )

  const destructuredSkip = `
    import { expect, test } from './helpers/harness'

    test('skips one framework', async ({ page }, { project: { name } }) => {
      test.skip(name === 'angular')
      await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible()
    })
  `
  assert.ok(
    checkMultiFrameworkSpecContent(destructuredSkip, 'packages/test/multi-framework/skip.e2e.spec.ts').some((v) =>
      v.includes('must not branch by framework'),
    ),
  )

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
  assert.ok(violations.some((v) => v.includes('./helpers/harness')))
})
