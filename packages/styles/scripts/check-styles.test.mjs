import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CRITICAL_CONTRAST_CONTRACTS,
  REQUIRED_CORE_TOKENS,
  validateBuiltStylesCss,
  validateTokenReferences,
  validateTokensCss,
} from './check-styles.mjs'
import { compositeOver, computeContrastRatio, parseCssColor } from './contrast.mjs'

test('validateTokensCss passes when :root, light, and dark tokens match (including shared light/dark selectors)', () => {
  const css = `
    :root { --tr-spacing-sm: 8px; }
    [data-tr-color-mode='light'], [data-tr-color-mode='dark'] { --tr-color-shared: #1476ff; }
    [data-tr-color-mode='light'] { --tr-color-bg: #fff; --tr-text-primary: #191919; color-scheme: light; }
    [data-tr-color-mode='dark'] { --tr-color-bg: #000; --tr-text-primary: #e6e6e6; color-scheme: dark; }
  `
  assert.deepEqual(validateTokensCss(css), [])
})

test('validates root aliases against the actual root cascade, including shared light declarations', () => {
  const css = `
    :root, [data-tr-color-mode='light'] { --tr-color-primary: #1476ff; }
    [data-tr-color-mode='dark'] { --tr-color-primary: #5291ff; }
    :root, [data-tr-theme], [data-tr-color-mode] { --tr-anchor-highlight-color: var(--tr-color-primary); }
  `
  assert.deepEqual(validateTokensCss(css), [])
  const darkOnly = css.replace(":root, [data-tr-color-mode='light']", "[data-tr-color-mode='light']")
  assert.ok(validateTokensCss(darkOnly).some((v) => v.includes('[root]') && v.includes('--tr-anchor-highlight-color')))
})

test('validateTokensCss rejects :root pollution, empty color modes, non-color theme asymmetry, and local-only dark tokens', () => {
  const polluted = `
    :root { --tr-spacing-sm: 8px; font-size: 16px; }
    :root[data-tr-color-mode="dark"] { font-size: 18px; }
    [data-tr-color-mode='light'] { --tr-color-bg: #fff; --tr-color-only-light: #111; --tr-shadow-only-light: none; }
    [data-tr-color-mode='dark'] { --tr-color-bg: #000; --tr-shadow-only-dark: 0 2px 4px #000; font-size: 12px; }
  `
  const violations = validateTokensCss(polluted)
  assert.ok(violations.some((v) => v.includes('font-size') && v.includes(':root must only')))
  assert.ok(violations.some((v) => v.includes(':root[data-tr-color-mode="dark"]') && v.includes('font-size')))
  assert.ok(violations.some((v) => v.includes("[data-tr-color-mode='dark']") && v.includes('font-size')))
  assert.ok(violations.some((v) => v.includes('--tr-color-only-light')))
  assert.ok(violations.some((v) => v.includes('--tr-shadow-only-light')))
  assert.ok(violations.some((v) => v.includes('--tr-shadow-only-dark')))

  const emptyColorModes = `
    :root { --tr-spacing-sm: 8px; }
    [data-tr-color-mode='light'] { color-scheme: light; }
    [data-tr-color-mode='dark'] { color-scheme: dark; }
  `
  const emptyViolations = validateTokensCss(emptyColorModes)
  assert.ok(emptyViolations.some((v) => v.includes('light mode block declares zero --tr-color-* tokens')))
  assert.ok(emptyViolations.some((v) => v.includes('dark mode block declares zero --tr-color-* tokens')))

  const localOnlyDarkToken = `
    :root { --tr-spacing-sm: 8px; }
    [data-tr-color-mode='light'] { --tr-color-bg: #fff; color-scheme: light; }
    [data-tr-color-mode='dark'] { color-scheme: dark; }
    [data-tr-color-mode='dark'] .tr-list { --tr-color-bg: #000; }
  `
  const localViolations = validateTokensCss(localOnlyDarkToken)
  assert.ok(localViolations.some((v) => v.includes('dark mode block declares zero --tr-color-* tokens')))
  assert.ok(localViolations.some((v) => v.includes('--tr-color-bg')))
})

test('validateTokensCss detects dangling references, cyclic var() references, missing required tokens, and contrast violations', () => {
  const brokenRefs = `
    :root {
      --tr-spacing-sm: 8px;
      --tr-calc-a: calc(var(--tr-calc-b) + 1px);
      --tr-calc-b: calc(var(--tr-calc-a) + 1px);
      --tr-fallback-self: var(--tr-unset-x, var(--tr-fallback-self));
    }
    [data-tr-color-mode='light'] {
      --tr-color-primary: var(--tr-color-missing);
      --tr-text-a: var(--tr-text-b);
      --tr-text-b: var(--tr-text-a);
    }
    [data-tr-color-mode='dark'] {
      --tr-color-primary: #5291ff;
      --tr-text-a: #e6e6e6;
      --tr-text-b: #e6e6e6;
    }
  `
  const refViolations = validateTokensCss(brokenRefs)
  assert.ok(refViolations.some((v) => v.includes('--tr-color-missing')))
  assert.ok(refViolations.some((v) => v.includes('cyclic token reference') && v.includes('--tr-text-a')))
  assert.ok(refViolations.some((v) => v.includes('cyclic token reference') && v.includes('--tr-calc-a')))
  assert.ok(refViolations.some((v) => v.includes('cyclic token reference') && v.includes('--tr-fallback-self')))

  const lowContrast = `
    :root { --tr-spacing-sm: 8px; }
    [data-tr-color-mode='light'] {
      --tr-color-primary: #1476ff;
      --tr-container-bg-default: #ffffff;
      --tr-text-primary: #cccccc;
    }
    [data-tr-color-mode='dark'] {
      --tr-color-primary: #5291ff;
      --tr-container-bg-default: #262626;
      --tr-text-primary: #e6e6e6;
    }
  `
  const contrastViolations = validateTokensCss(lowContrast, 'dist/tokens.css', {
    requiredTokens: { root: ['--tr-spacing-sm', '--tr-missing-root'], theme: ['--tr-color-primary'] },
    contrastContracts: [{ fg: '--tr-text-primary', bg: '--tr-container-bg-default', minRatio: 4.5 }],
  })
  assert.ok(contrastViolations.some((v) => v.includes('missing required :root token "--tr-missing-root"')))
  assert.ok(contrastViolations.some((v) => v.includes('[light]: contrast ratio') && v.includes('below required 4.5:1')))
  assert.ok(!contrastViolations.some((v) => v.includes('[dark]: contrast ratio')))
})

test('contrast helpers accurately parse colors, composite alpha, and compute WCAG 2.1 ratios', () => {
  assert.deepEqual(parseCssColor('#fff'), [255, 255, 255, 1])
  assert.deepEqual(parseCssColor('#191919'), [25, 25, 25, 1])
  assert.equal(parseCssColor('#0g0'), null)
  assert.equal(parseCssColor('#0g0g0g'), null)
  assert.equal(parseCssColor('#1234567z'), null)
  assert.deepEqual(parseCssColor('rgba(0, 0, 0, 0.5)'), [0, 0, 0, 0.5])
  assert.deepEqual(parseCssColor('rgb(255 255 255 / 50%)'), [255, 255, 255, 0.5])

  const blackWhite = computeContrastRatio([0, 0, 0, 1], [255, 255, 255, 1])
  assert.ok(Math.abs(blackWhite - 21) < 0.01)

  const overWhite = compositeOver([0, 0, 0, 0.5], [255, 255, 255, 1])
  assert.ok(Math.abs(overWhite[0] - 127.5) < 0.01)
  assert.ok(REQUIRED_CORE_TOKENS.theme.includes('--tr-shadow-md'))
  assert.ok(CRITICAL_CONTRAST_CONTRACTS.some((c) => c.fg === '--tr-attachments-meta-color'))
  assert.ok(CRITICAL_CONTRAST_CONTRACTS.length >= 20)
})

test('validateBuiltStylesCss allows scoped selectors and tr-* custom hosts while rejecting global leaks, foreign :root tokens, and dangling var() refs', () => {
  const validScoped = `
    :root, [data-tr-theme], [data-tr-color-mode] { --tr-list-gap: 8px; }
    tr-welcome { display: contents; }
    .tr-list :is(input, button:disabled) { opacity: 0.5; gap: var(--tr-list-gap); }
    :is(.tr-list, .tr-item) { box-sizing: border-box; color: var(--tr-text-primary); }
    [data-tr-color-mode="dark"] .tr-list button { color: inherit; }
    .tr-list button { cursor: pointer; }
    .tr-list + .tr-item { margin-top: 8px; }
    .tr-welcome .tr-welcome-inner { display: flex; }
  `
  assert.deepEqual(
    validateBuiltStylesCss(validScoped, 'dist/list.css', {
      componentName: 'list',
      knownTokens: new Set(['--tr-text-primary']),
    }),
    [],
  )

  const invalidThemeDecl = `
    [data-tr-theme] { font-size: 16px; }
    [data-tr-theme] button { color: red; }
    [data-tr-color-mode] { color: red; }
  `
  const themeViolations = validateBuiltStylesCss(invalidThemeDecl, 'dist/theme-leak.css')
  assert.ok(themeViolations.some((v) => v.includes('[data-tr-theme] must only declare --tr-*')))
  assert.ok(themeViolations.some((v) => v.includes('unscoped global selector "[data-tr-theme] button"')))
  assert.ok(themeViolations.some((v) => v.includes('[data-tr-color-mode] must only declare --tr-*')))

  const invalid = `
    .tr-icon::before { content: "}"; }
    body { margin: 0; }
    section { padding: 8px; }
    body>button { border: 0; }
    [data-tr-color-mode="dark"] button { color: red; }
    :is(.tr-list, button) { color: red; }
    .tr-list + button { color: red; }
    .tr-list[data-label="hello world"] + button { color: red; }
    .tr-list ~ p { color: red; }
    tr-welcome > .tr-welcome-inner { display: flex; }
  `
  const violations = validateBuiltStylesCss(invalid, 'dist/welcome.css')
  assert.ok(violations.some((v) => v.includes('unscoped global selector "body"')))
  assert.ok(violations.some((v) => v.includes('unscoped global selector "section"')))
  assert.ok(violations.some((v) => v.includes('unscoped global selector "body>button"')))
  assert.ok(violations.some((v) => v.includes('[data-tr-color-mode="dark"] button')))
  assert.ok(violations.some((v) => v.includes(':is(.tr-list, button)')))
  assert.ok(violations.some((v) => v.includes('.tr-list + button')))
  assert.ok(violations.some((v) => v.includes('.tr-list[data-label="hello world"] + button')))
  assert.ok(violations.some((v) => v.includes('.tr-list ~ p')))
  assert.ok(violations.some((v) => v.includes('Angular custom host selector')))
  assert.equal(violations.length, 9)

  // Component stylesheet must not pollute :root with foreign tokens or reference undeclared tokens
  const foreignRootAndDangling = `
    :root { --tr-color-primary: #ff0000; }
    .tr-welcome { color: var(--tr-not-declared); background: var(--tr-optional, #fff); }
  `
  const compViolations = validateBuiltStylesCss(foreignRootAndDangling, 'dist/welcome.css', {
    componentName: 'welcome',
    knownTokens: new Set(['--tr-text-primary']),
  })
  assert.ok(compViolations.some((v) => v.includes('--tr-welcome-*') && v.includes('--tr-color-primary')))
  assert.ok(compViolations.some((v) => v.includes('var(--tr-not-declared)')))
  assert.ok(!compViolations.some((v) => v.includes('--tr-optional')))

  // Component stylesheet must not declare cyclic custom properties, even when a later selector redeclares one token
  const cyclicComponentCss = `
    .tr-card {
      --tr-card-a: calc(var(--tr-card-b) + 2px);
      --tr-card-b: var(--tr-card-a);
      padding: var(--tr-card-a);
    }
    .tr-card-alt {
      --tr-card-a: 4px;
    }
  `
  assert.ok(
    validateBuiltStylesCss(cyclicComponentCss, 'dist/card.css', { componentName: 'card' }).some(
      (v) => v.includes('cyclic token reference') && v.includes('.tr-card'),
    ),
  )

  // Split blocks of the same selector forming a cycle must be merged and detected
  const splitSameSelectorCycle = `
    .tr-card { --tr-card-x: var(--tr-card-y); }
    .tr-card { --tr-card-y: var(--tr-card-x); }
  `
  assert.ok(
    validateBuiltStylesCss(splitSameSelectorCycle, 'dist/card.css', { componentName: 'card' }).some(
      (v) => v.includes('cyclic token reference') && v.includes('.tr-card'),
    ),
  )

  // Unconditional :root cycle must still be caught even when @media overrides one token
  const mediaMaskedRootCycle = `
    :root {
      --tr-card-a: var(--tr-card-b);
      --tr-card-b: var(--tr-card-a);
    }
    @media (min-width: 800px) {
      :root {
        --tr-card-a: 12px;
      }
    }
  `
  assert.ok(
    validateBuiltStylesCss(mediaMaskedRootCycle, 'dist/card.css', { componentName: 'card' }).some(
      (v) => v.includes('cyclic token reference') && v.includes('[:root]'),
    ),
  )

  // Cross-@layer declarations on the same selector participate in the same cascade and must detect cycles
  const crossLayerCycle = `
    @layer base {
      .tr-card { --tr-card-a: var(--tr-card-b); }
    }
    @layer components {
      .tr-card { --tr-card-b: var(--tr-card-a); }
    }
  `
  assert.ok(
    validateBuiltStylesCss(crossLayerCycle, 'dist/card.css', { componentName: 'card' }).some(
      (v) => v.includes('cyclic token reference') && v.includes('.tr-card'),
    ),
  )

  // Nested conditional blocks (@media > @supports) must inherit enclosing conditional declarations
  const nestedConditionalCycle = `
    @media (min-width: 800px) {
      .tr-card { --tr-card-a: var(--tr-card-b); }
      @supports (display: grid) {
        .tr-card { --tr-card-b: var(--tr-card-a); }
      }
    }
  `
  assert.ok(
    validateBuiltStylesCss(nestedConditionalCycle, 'dist/card.css', { componentName: 'card' }).some(
      (v) => v.includes('cyclic token reference') && v.includes('.tr-card'),
    ),
  )

  // Unrelated sibling @media conditions must stay separate and not trigger false-positive cycles
  const siblingConditionalCss = `
    @media (max-width: 600px) {
      .tr-card { --tr-card-a: var(--tr-card-b); }
    }
    @media (min-width: 800px) {
      .tr-card { --tr-card-b: var(--tr-card-a); }
    }
  `
  assert.deepEqual(validateBuiltStylesCss(siblingConditionalCss, 'dist/card.css', { componentName: 'card' }), [])

  // Descendant inheriting a resolved :root custom property must not trigger a false-positive cycle
  const descendantInheritedCss = `
    :root {
      --tr-card-a: var(--tr-card-b);
      --tr-card-b: 12px;
    }
    :root .tr-card {
      --tr-card-b: var(--tr-card-a);
    }
  `
  assert.deepEqual(validateBuiltStylesCss(descendantInheritedCss, 'dist/card.css', { componentName: 'card' }), [])

  // Mutually exclusive selectors defining inverse aliases must not trigger false-positive cycles
  const mutuallyExclusiveCss = `
    .tr-card-a { --tr-card-x: var(--tr-card-y); }
    .tr-card-b { --tr-card-y: var(--tr-card-x); }
  `
  assert.deepEqual(validateBuiltStylesCss(mutuallyExclusiveCss, 'dist/card.css', { componentName: 'card' }), [])

  // Quoted opening brace vs. normal control string must both report the trailing global `body` selector
  const withQuotedOpenBrace = `.tr-list::before { content: "{"; } body { margin: 0; }`
  const withControlString = `.tr-list::before { content: "x"; } body { margin: 0; }`
  assert.ok(validateBuiltStylesCss(withQuotedOpenBrace, 'dist/open-brace.css').some((v) => v.includes('"body"')))
  assert.ok(validateBuiltStylesCss(withControlString, 'dist/control.css').some((v) => v.includes('"body"')))
  assert.deepEqual(validateTokenReferences('.tr-x { color: var(--tr-ok); }', new Set(['--tr-ok'])), [])
})
