import assert from 'node:assert/strict'
import test from 'node:test'
import { checkImportBoundaries, checkMultiFrameworkSpecContent } from './check-multi-framework-testing-guards.mjs'

test('checkImportBoundaries rejects framework leakage, side-effect/template imports, string-delimiter tricks, Vue SFC blocks, and stylesheet @imports', () => {
  assert.ok(checkImportBoundaries("import { ref } from 'vue'", 'packages/core/src/a.ts').length > 0)
  assert.ok(checkImportBoundaries("import 'vue'\nimport { ok } from './ok'", 'packages/core/src/a.ts').length > 0)
  assert.ok(checkImportBoundaries('const mod = await import(`vue`)', 'packages/core/src/a.ts').length > 0)
  assert.ok(
    checkImportBoundaries("const marker = '/*'\nimport { ref } from 'vue'\nconst end = '*/'", 'packages/core/src/a.ts')
      .length > 0,
  )
  assert.ok(checkImportBoundaries("import { ref } from 'vue'", 'packages/react/src/a.tsx').length > 0)
  assert.ok(checkImportBoundaries("import 'zone.js'\nimport { x } from './x'", 'packages/angular/src/a.ts').length > 0)
  assert.ok(
    checkImportBoundaries(
      "import '../../../styles/src/tokens/root.css'\nimport { App } from './App'",
      'packages/demos/react-demo/src/main.tsx',
    ).length > 0,
  )
  assert.ok(
    checkImportBoundaries("@import '../../../styles/src/tokens/root.css';", 'packages/demos/vue-demo/src/demo.css')
      .length > 0,
  )
  assert.ok(
    checkImportBoundaries('@import url(../../../styles/src/tokens/root.css);', 'packages/demos/vue-demo/src/demo.css')
      .length > 0,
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
      '<script setup>import { X } from "../../../components/src/welcome/index.vue"</script>',
      'packages/demos/vue-demo/src/App.vue',
    ).length > 0,
  )
  assert.ok(
    checkImportBoundaries(
      '<style>@import "../../../styles/src/tokens/root.css";</style>',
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

test('checkMultiFrameworkSpecContent ignores comments, requires harness test fixture, and rejects contract violations', () => {
  const compliantWithComments = `
    // Note: avoid waitForTimeout() and .tr-button selectors in contract specs
    /* Do not use test.only() or testInfo.project.name */
    import { expect, test } from './helpers/harness'

    test('works identically', async ({ page }) => {
      await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible()
    })
  `
  assert.deepEqual(
    checkMultiFrameworkSpecContent(compliantWithComments, 'packages/test/multi-framework/ok.e2e.spec.ts'),
    [],
  )

  const namespaceImport = `
    import * as pw from '@playwright/test'
    import { expect, test } from './helpers/harness'

    test('imports raw playwright namespace', async ({ page }) => {
      void pw
      await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible()
    })
  `
  assert.ok(
    checkMultiFrameworkSpecContent(namespaceImport, 'packages/test/multi-framework/ns.e2e.spec.ts').some((v) =>
      v.includes('./helpers/harness'),
    ),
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
