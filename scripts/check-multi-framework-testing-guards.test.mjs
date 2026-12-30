import assert from 'node:assert/strict'
import test from 'node:test'
import {
  checkImportBoundaries,
  checkMultiFrameworkSpecContent,
  checkPackageSubpathExports,
  checkVisualSpecContent,
  parseRegisteredVisualExceptions,
} from './check-multi-framework-testing-guards.mjs'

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
      "import { resolveOverlayTarget } from '@opentiny/tiny-robot-core/dom'",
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

test('checkMultiFrameworkSpecContent scopes @allow-framework-diff to the annotated branch only', () => {
  const singleAnnotated = `
    import { expect, test } from './helpers/harness'

    test('approved diff only', async ({ page }, testInfo) => {
      // @allow-framework-diff(issue#123)
      // temporary tracked difference
      if (testInfo.project.name === 'angular') {
        await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible()
      }
    })
  `
  assert.deepEqual(
    checkMultiFrameworkSpecContent(singleAnnotated, 'packages/test/multi-framework/approved.e2e.spec.ts'),
    [],
  )

  const secondBranchUnannotated = `
    import { expect, test } from './helpers/harness'

    test('one approved, one unapproved', async ({ page }, testInfo) => {
      // @allow-framework-diff(issue#123)
      if (testInfo.project.name === 'angular') {
        await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible()
      }

      if (testInfo.project.name === 'react') {
        await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible()
      }
    })
  `
  const secondViolations = checkMultiFrameworkSpecContent(
    secondBranchUnannotated,
    'packages/test/multi-framework/mixed.e2e.spec.ts',
  )
  assert.equal(secondViolations.length, 1)
  assert.ok(secondViolations[0].includes(':10:'))
  assert.ok(secondViolations[0].includes('must not branch by framework'))

  const inlineAnnotatedWithSecondBranch = `
    import { expect, test } from './helpers/harness'

    test('inline approved, second unapproved', async ({ page }, testInfo) => {
      if (testInfo.project.name === 'angular') { // @allow-framework-diff(issue#456)
        await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible()
      }
      const fw = await page.locator('main').getAttribute('data-framework')
      void fw
    })
  `
  const inlineViolations = checkMultiFrameworkSpecContent(
    inlineAnnotatedWithSecondBranch,
    'packages/test/multi-framework/inline.e2e.spec.ts',
  )
  assert.equal(inlineViolations.length, 1)
  assert.ok(inlineViolations[0].includes(':8:'))

  const fileTopOrStringFakeAnnotation = `
    // @allow-framework-diff(issue#789)

    import { expect, test } from './helpers/harness'

    test('fake or detached annotations do not exempt', async ({ page }, testInfo) => {
      const marker = '// @allow-framework-diff(issue#999)'
      void marker
      if (testInfo.project.name === 'vue') {
        await expect(page.getByRole('button', { name: 'Submit' })).toBeVisible()
      }
    })
  `
  const detachedViolations = checkMultiFrameworkSpecContent(
    fileTopOrStringFakeAnnotation,
    'packages/test/multi-framework/detached.e2e.spec.ts',
  )
  assert.equal(detachedViolations.length, 1)
  assert.ok(detachedViolations[0].includes(':9:'))

  const ambiguousSameLineInline = `
    import { expect, test } from './helpers/harness'

    test('two branches on one line', async ({ page }, testInfo) => {
      if (testInfo.project.name === 'angular') void page; if (testInfo.project.name === 'react') void page; // @allow-framework-diff(issue#123)
    })
  `
  const sameLineInlineViolations = checkMultiFrameworkSpecContent(
    ambiguousSameLineInline,
    'packages/test/multi-framework/same-line-inline.e2e.spec.ts',
  )
  assert.equal(sameLineInlineViolations.length, 1)
  assert.ok(sameLineInlineViolations[0].includes(':5:'))
  assert.ok(sameLineInlineViolations[0].includes('ambiguous same-line framework branches'))

  const ambiguousSameLineAbove = `
    import { expect, test } from './helpers/harness'

    test('two branches on one line with annotation above', async ({ page }, testInfo) => {
      // @allow-framework-diff(issue#123)
      if (testInfo.project.name === 'angular') void page; if (testInfo.project.name === 'react') void page;
    })
  `
  const sameLineAboveViolations = checkMultiFrameworkSpecContent(
    ambiguousSameLineAbove,
    'packages/test/multi-framework/same-line-above.e2e.spec.ts',
  )
  assert.equal(sameLineAboveViolations.length, 1)
  assert.ok(sameLineAboveViolations[0].includes(':6:'))
  assert.ok(sameLineAboveViolations[0].includes('ambiguous same-line framework branches'))
})

test('checkPackageSubpathExports enforces ESM/CJS export parity with src/*/index.ts entries', () => {
  const validPkg = {
    exports: {
      '.': {
        import: { types: './dist/index.d.ts', default: './dist/index.js' },
        require: { types: './dist/index.d.cts', default: './dist/index.cjs' },
      },
      './dom': {
        import: { types: './dist/dom/index.d.ts', default: './dist/dom/index.js' },
        require: { types: './dist/dom/index.d.cts', default: './dist/dom/index.cjs' },
      },
      './sender/editor': {
        import: { types: './dist/sender/editor/index.d.ts', default: './dist/sender/editor/index.js' },
        require: { types: './dist/sender/editor/index.d.cts', default: './dist/sender/editor/index.cjs' },
      },
    },
  }
  assert.deepEqual(checkPackageSubpathExports(validPkg, ['dom', 'sender/editor'], 'packages/core'), [])

  const nestedLocalePkg = {
    exports: {
      ...validPkg.exports,
      './locales/en-US': {
        import: { types: './dist/locales/en-US/index.d.ts', default: './dist/locales/en-US/index.js' },
        require: { types: './dist/locales/en-US/index.d.cts', default: './dist/locales/en-US/index.cjs' },
      },
      './locales/en-US/model-selector': {
        import: {
          types: './dist/locales/en-US/model-selector.d.ts',
          default: './dist/locales/en-US/model-selector.js',
        },
        require: {
          types: './dist/locales/en-US/model-selector.d.cts',
          default: './dist/locales/en-US/model-selector.cjs',
        },
      },
    },
  }
  assert.deepEqual(
    checkPackageSubpathExports(
      nestedLocalePkg,
      [
        { subpath: 'dom', distBase: 'dom/index' },
        { subpath: 'sender/editor', distBase: 'sender/editor/index' },
        { subpath: 'locales/en-US', distBase: 'locales/en-US/index' },
        { subpath: 'locales/en-US/model-selector', distBase: 'locales/en-US/model-selector' },
      ],
      'packages/core',
    ),
    [],
  )

  const brokenPkg = {
    exports: {
      '.': {
        import: { types: './dist/index.d.ts', default: './dist/index.js' },
        require: { types: './dist/index.d.cts', default: './dist/index.cjs' },
      },
      './stale': {
        import: { types: './dist/stale/index.d.ts', default: './dist/stale/index.js' },
        require: { types: './dist/stale/index.d.cts', default: './dist/stale/index.cjs' },
      },
    },
  }
  const violations = checkPackageSubpathExports(brokenPkg, ['dom', 'welcome'], 'packages/core')
  assert.ok(violations.some((v) => v.includes('missing subpath "./dom"')))
  assert.ok(violations.some((v) => v.includes('missing subpath "./welcome"')))
  assert.ok(violations.some((v) => v.includes('exports["./stale"] has no matching')))
})

test('checkVisualSpecContent enforces visual harness usage and blocks unauthorized threshold weakening', () => {
  const validVisual = `
    import { registerVisualGroup } from '../helpers/visualHarness'
    registerVisualGroup('basic')
  `
  assert.deepEqual(checkVisualSpecContent(validVisual, 'packages/test/visual/specs/basic.visual.spec.ts'), [])

  const badVisual = `
    import { test, expect } from '@playwright/test'
    test.only('weakened', async ({ page }) => {
      await page.waitForTimeout(200)
      await expect(page).toHaveScreenshot('x.png', { maxDiffPixels: 100, mask: [page.locator('div')] })
    })
  `
  const violations = checkVisualSpecContent(badVisual, 'packages/test/visual/specs/bad.visual.spec.ts')
  assert.ok(violations.some((v) => v.includes('.only()')))
  assert.ok(violations.some((v) => v.includes('waitForTimeout')))
  assert.ok(violations.some((v) => v.includes('visualHarness')))
  assert.ok(violations.some((v) => v.includes('@allow-visual-exception')))

  const approvedException = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default approved angular diff', async ({ page }, testInfo) => {
      if (testInfo.project.name === 'angular') {
        // @allow-visual-exception(issue#999)
        await expect(page).toHaveScreenshot(['sender', 'default.png'], { maxDiffPixels: 4 })
      }
    })
  `
  const emptyRegistry = parseRegisteredVisualExceptions(
    '| Component / Scenario | Framework | Tracking Issue | Reason | Reviewer | Mitigation |\n| --- | --- | --- | --- | --- | --- |\n| *(none)* | — | — | — | — | — |',
  )
  assert.ok(
    checkVisualSpecContent(approvedException, 'packages/test/visual/specs/sender.visual.spec.ts', emptyRegistry).some(
      (v) => v.includes('is not registered'),
    ),
  )

  const populatedRegistry = parseRegisteredVisualExceptions(
    '| Component / Scenario | Framework | Tracking Issue | Reason | Reviewer | Mitigation |\n| --- | --- | --- | --- | --- | --- |\n| `sender/default` | angular | issue#999 | font glyph diff | @maintainer | maxDiffPixels: 4 |',
  )
  assert.deepEqual(
    checkVisualSpecContent(approvedException, 'packages/test/visual/specs/sender.visual.spec.ts', populatedRegistry),
    [],
  )

  // Unrelated scenario (bubble) citing sender/default exception must be rejected
  const wrongScenarioException = `
    import { expect, test } from '../helpers/visualHarness'
    test('bubble/basic-roles tries to reuse sender exception', async ({ page }, testInfo) => {
      if (testInfo.project.name === 'angular') {
        // @allow-visual-exception(issue#999)
        await expect(page).toHaveScreenshot(['bubble', 'basic-roles.png'], { maxDiffPixels: 4 })
      }
    })
  `
  assert.ok(
    checkVisualSpecContent(
      wrongScenarioException,
      'packages/test/visual/specs/bubble.visual.spec.ts',
      populatedRegistry,
    ).some((v) => v.includes('does not match this assertion')),
  )

  // Wrong framework (react) citing angular-only exception must be rejected
  const wrongFrameworkException = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default tries to reuse angular exception on react', async ({ page }, testInfo) => {
      if (testInfo.project.name === 'react') {
        // @allow-visual-exception(issue#999)
        await expect(page).toHaveScreenshot(['sender', 'default.png'], { maxDiffPixels: 4 })
      }
    })
  `
  assert.ok(
    checkVisualSpecContent(
      wrongFrameworkException,
      'packages/test/visual/specs/sender.visual.spec.ts',
      populatedRegistry,
    ).some((v) => v.includes('does not match this assertion')),
  )

  // Multiple scenarios in one test: test title mentions sender/default, but override targets bubble/basic -> MUST reject
  const multiScenarioSameTestOverride = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default and bubble/basic', async ({ page }, testInfo) => {
      if (testInfo.project.name === 'angular') {
        // @allow-visual-exception(issue#999)
        await expect(page).toHaveScreenshot(['bubble', 'basic.png'], { maxDiffPixels: 4 })
      }
    })
  `
  assert.ok(
    checkVisualSpecContent(
      multiScenarioSameTestOverride,
      'packages/test/visual/specs/chat-core.visual.spec.ts',
      populatedRegistry,
    ).some((v) => v.includes('does not match this assertion')),
  )

  // Closed sibling angular block must NOT satisfy framework scope for a subsequent unguarded override
  const closedSiblingFrameworkBlock = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default unguarded after sibling angular check', async ({ page }, testInfo) => {
      if (testInfo.project.name === 'angular') {
        void page
      }
      // @allow-visual-exception(issue#999)
      await expect(page).toHaveScreenshot(['sender', 'default.png'], { maxDiffPixels: 4 })
    })
  `
  assert.ok(
    checkVisualSpecContent(
      closedSiblingFrameworkBlock,
      'packages/test/visual/specs/sender.visual.spec.ts',
      populatedRegistry,
    ).some((v) => v.includes('does not match this assertion')),
  )

  // Negated framework condition `!(project.name === 'angular')` must be rejected
  const negatedFrameworkGuard = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default negated angular guard', async ({ page }, testInfo) => {
      if (!(testInfo.project.name === 'angular')) {
        // @allow-visual-exception(issue#999)
        await expect(page).toHaveScreenshot(['sender', 'default.png'], { maxDiffPixels: 4 })
      }
    })
  `
  assert.ok(
    checkVisualSpecContent(
      negatedFrameworkGuard,
      'packages/test/visual/specs/sender.visual.spec.ts',
      populatedRegistry,
    ).some((v) => v.includes('does not match this assertion')),
  )

  // Prefix-matching scenario `sender/default-extra.png` must NOT satisfy `sender/default`
  const prefixScenarioOverride = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default-extra must not match sender/default', async ({ page }, testInfo) => {
      if (testInfo.project.name === 'angular') {
        // @allow-visual-exception(issue#999)
        await expect(page).toHaveScreenshot(['sender', 'default-extra.png'], { maxDiffPixels: 4 })
      }
    })
  `
  assert.ok(
    checkVisualSpecContent(
      prefixScenarioOverride,
      'packages/test/visual/specs/sender.visual.spec.ts',
      populatedRegistry,
    ).some((v) => v.includes('does not match this assertion')),
  )

  // Valid theme/viewport variants of `sender/default` (e.g. `default.dark.mobile.png`) still match exact scenario
  const validVariantException = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default dark mobile variant', async ({ page }, testInfo) => {
      if (testInfo.project.name === 'angular') {
        // @allow-visual-exception(issue#999)
        await expect(page).toHaveScreenshot(['sender', 'default.dark.mobile.png'], { maxDiffPixels: 4 })
      }
    })
  `
  assert.deepEqual(
    checkVisualSpecContent(
      validVariantException,
      'packages/test/visual/specs/sender.visual.spec.ts',
      populatedRegistry,
    ),
    [],
  )

  // Operator precedence: `project.name === 'angular' && true || true` is true for ALL frameworks -> MUST reject
  const precedenceWidenedGuard = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default widened by || true', async ({ page }, testInfo) => {
      if (testInfo.project.name === 'angular' && true || true) {
        // @allow-visual-exception(issue#999)
        await expect(page).toHaveScreenshot(['sender', 'default.png'], { maxDiffPixels: 4 })
      }
    })
  `
  assert.ok(
    checkVisualSpecContent(
      precedenceWidenedGuard,
      'packages/test/visual/specs/sender.visual.spec.ts',
      populatedRegistry,
    ).some((v) => v.includes('does not match this assertion')),
  )

  // Inline ternary with weakening fallback branch (`? 4 : 4`) -> MUST reject
  const weakeningTernaryFallback = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default ternary weakens all frameworks', async ({ page }, testInfo) => {
      // @allow-visual-exception(issue#999)
      await expect(page).toHaveScreenshot(['sender', 'default.png'], {
        maxDiffPixels: testInfo.project.name === 'angular' ? 4 : 4,
      })
    })
  `
  assert.ok(
    checkVisualSpecContent(
      weakeningTernaryFallback,
      'packages/test/visual/specs/sender.visual.spec.ts',
      populatedRegistry,
    ).some((v) => v.includes('does not match this assertion')),
  )

  // Inline ternary with strict non-weakening fallback (`? 4 : 0`) -> MUST accept
  const safeTernaryOverride = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default safe angular ternary', async ({ page }, testInfo) => {
      // @allow-visual-exception(issue#999)
      await expect(page).toHaveScreenshot(['sender', 'default.png'], {
        maxDiffPixels: testInfo.project.name === 'angular' ? 4 : 0,
      })
    })
  `
  assert.deepEqual(
    checkVisualSpecContent(safeTernaryOverride, 'packages/test/visual/specs/sender.visual.spec.ts', populatedRegistry),
    [],
  )

  // Unrelated identifier (`targetFramework === 'angular'`) must NOT satisfy active Playwright project scope
  const unrelatedIdentifierGuard = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default unrelated identifier', async ({ page }) => {
      const targetFramework = 'angular'
      if (targetFramework === 'angular') {
        // @allow-visual-exception(issue#999)
        await expect(page).toHaveScreenshot(['sender', 'default.png'], { maxDiffPixels: 4 })
      }
    })
  `
  assert.ok(
    checkVisualSpecContent(
      unrelatedIdentifierGuard,
      'packages/test/visual/specs/sender.visual.spec.ts',
      populatedRegistry,
    ).some((v) => v.includes('does not match this assertion')),
  )

  // Local spoofed `const project = { name: 'angular' }` (not bound to TestInfo) must be rejected
  const spoofedLocalProjectGuard = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default spoofed local project object', async ({ page }) => {
      const project = { name: 'angular' }
      if (project.name === 'angular') {
        // @allow-visual-exception(issue#999)
        await expect(page).toHaveScreenshot(['sender', 'default.png'], { maxDiffPixels: 4 })
      }
    })
  `
  assert.ok(
    checkVisualSpecContent(
      spoofedLocalProjectGuard,
      'packages/test/visual/specs/sender.visual.spec.ts',
      populatedRegistry,
    ).some((v) => v.includes('does not match this assertion')),
  )

  // Destructured Playwright TestInfo `{ project }` is legitimately bound to active project -> MUST accept
  const destructuredTestInfoProject = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default destructured project', async ({ page }, { project }) => {
      if (project.name === 'angular') {
        // @allow-visual-exception(issue#999)
        await expect(page).toHaveScreenshot(['sender', 'default.png'], { maxDiffPixels: 4 })
      }
    })
  `
  assert.deepEqual(
    checkVisualSpecContent(
      destructuredTestInfoProject,
      'packages/test/visual/specs/sender.visual.spec.ts',
      populatedRegistry,
    ),
    [],
  )

  // Nested callback parameter shadowing `testInfo` must be rejected
  const nestedShadowedTestInfo = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default nested callback shadows testInfo', async ({ page }, testInfo) => {
      void testInfo
      await (async (testInfo) => {
        if (testInfo.project.name === 'angular') {
          // @allow-visual-exception(issue#999)
          await expect(page).toHaveScreenshot(['sender', 'default.png'], { maxDiffPixels: 4 })
        }
      })({ project: { name: 'angular' } })
    })
  `
  assert.ok(
    checkVisualSpecContent(
      nestedShadowedTestInfo,
      'packages/test/visual/specs/sender.visual.spec.ts',
      populatedRegistry,
    ).some((v) => v.includes('does not match this assertion')),
  )

  // Nested destructuring `{ project: { name } }` with TS type annotation is bound to active project -> MUST accept
  const nestedDestructuredProjectName = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default nested destructured project name', async ({ page }, { project: { name } }: { project: { name: string } }) => {
      if (name === 'angular') {
        // @allow-visual-exception(issue#999)
        await expect(page).toHaveScreenshot(['sender', 'default.png'], { maxDiffPixels: 4 })
      }
    })
  `
  assert.deepEqual(
    checkVisualSpecContent(
      nestedDestructuredProjectName,
      'packages/test/visual/specs/sender.visual.spec.ts',
      populatedRegistry,
    ),
    [],
  )

  // `else` branch of `if (testInfo.project.name === 'angular')` must be rejected
  const elseBranchOverride = `
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default else branch runs on non-angular', async ({ page }, testInfo) => {
      if (testInfo.project.name === 'angular') {
        void page
      } else {
        // @allow-visual-exception(issue#999)
        await expect(page).toHaveScreenshot(['sender', 'default.png'], { maxDiffPixels: 4 })
      }
    })
  `
  assert.ok(
    checkVisualSpecContent(
      elseBranchOverride,
      'packages/test/visual/specs/sender.visual.spec.ts',
      populatedRegistry,
    ).some((v) => v.includes('does not match this assertion')),
  )

  // Dynamic snapshot variable guarded by an unrelated equality condition must be rejected
  const dynamicUnprovableSnapshot = `
    import { expect, test } from '../helpers/visualHarness'
    test('visual scenarios', async ({ page }, testInfo) => {
      const fixture = 'sender/default'
      const snapshot = ['bubble', 'basic.png']
      if (fixture === 'sender/default' && testInfo.project.name === 'angular') {
        // @allow-visual-exception(issue#999)
        await expect(page).toHaveScreenshot(snapshot, { maxDiffPixels: 4 })
      }
    })
  `
  assert.ok(
    checkVisualSpecContent(
      dynamicUnprovableSnapshot,
      'packages/test/visual/specs/chat-core.visual.spec.ts',
      populatedRegistry,
    ).some((v) => v.includes('does not match this assertion')),
  )

  // Detached file-top comment or unannotated second override must be rejected
  const detachedException = `
    // @allow-visual-exception(issue#999)
    import { expect, test } from '../helpers/visualHarness'
    test('sender/default detached comment', async ({ page }, testInfo) => {
      if (testInfo.project.name === 'angular') {
        await expect(page).toHaveScreenshot(['sender', 'default.png'], { maxDiffPixels: 4 })
      }
    })
  `
  assert.ok(
    checkVisualSpecContent(
      detachedException,
      'packages/test/visual/specs/sender.visual.spec.ts',
      populatedRegistry,
    ).some((v) => v.includes('@allow-visual-exception')),
  )

  assert.ok(
    checkImportBoundaries("import x from '../../components/src/sender/index.ts'", 'packages/test/visual/scenarios.ts')
      .length > 0,
  )
})
