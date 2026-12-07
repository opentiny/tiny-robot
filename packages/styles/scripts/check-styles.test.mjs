import assert from 'node:assert/strict'
import test from 'node:test'
import { validateBuiltStylesCss, validateTokensCss } from './check-styles.mjs'

test('validateTokensCss passes when :root, light, and dark color tokens match', () => {
  const css = `
    :root { --tr-spacing-sm: 8px; }
    [data-tr-color-mode='light'] { --tr-color-bg: #fff; color-scheme: light; }
    [data-tr-color-mode='dark'] { --tr-color-bg: #000; color-scheme: dark; }
  `
  assert.deepEqual(validateTokensCss(css), [])
})

test('validateTokensCss rejects :root global style pollution and dark/light color token drift', () => {
  const css = `
    :root { --tr-spacing-sm: 8px; font-size: 16px; }
    [data-tr-color-mode='light'] { --tr-color-bg: #fff; --tr-color-only-light: #111; }
    [data-tr-color-mode='dark'] { --tr-color-bg: #000; }
  `
  const violations = validateTokensCss(css)
  assert.ok(violations.some((v) => v.includes('font-size')))
  assert.ok(violations.some((v) => v.includes('--tr-color-only-light')))
})

test('validateBuiltStylesCss rejects unscoped global selectors and direct-child tr-* host combinators', () => {
  const css = `
    body { margin: 0; }
    tr-welcome > .tr-welcome-inner { display: flex; }
    .tr-welcome .tr-welcome-inner { display: flex; }
  `
  const violations = validateBuiltStylesCss(css, 'dist/welcome.css')
  assert.ok(violations.some((v) => v.includes('unscoped global selector "body"')))
  assert.ok(violations.some((v) => v.includes('Angular custom host selector')))
  assert.equal(violations.length, 2)
})
