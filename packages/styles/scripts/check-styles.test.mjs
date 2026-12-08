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

test('validateTokensCss rejects :root pollution, empty color modes, and local-only dark tokens masking missing global tokens', () => {
  const polluted = `
    :root { --tr-spacing-sm: 8px; font-size: 16px; }
    :root[data-tr-color-mode="dark"] { font-size: 18px; }
    [data-tr-color-mode='light'] { --tr-color-bg: #fff; --tr-color-only-light: #111; }
    [data-tr-color-mode='dark'] { --tr-color-bg: #000; font-size: 12px; }
  `
  const violations = validateTokensCss(polluted)
  assert.ok(violations.some((v) => v.includes('font-size') && v.includes(':root must only')))
  assert.ok(violations.some((v) => v.includes(':root[data-tr-color-mode="dark"]') && v.includes('font-size')))
  assert.ok(violations.some((v) => v.includes("[data-tr-color-mode='dark']") && v.includes('font-size')))
  assert.ok(violations.some((v) => v.includes('--tr-color-only-light')))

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

test('validateBuiltStylesCss allows scoped selectors and tr-* custom hosts while rejecting theme-prefixed, sibling, brace-string, and :is() global leaks', () => {
  const validScoped = `
    :root, [data-tr-theme], [data-tr-color-mode] { --tr-welcome-bg: #fff; }
    tr-welcome { display: contents; }
    .tr-list :is(input, button:disabled) { opacity: 0.5; }
    :is(.tr-list, .tr-item) { box-sizing: border-box; }
    [data-tr-color-mode="dark"] .tr-list button { color: inherit; }
    .tr-list button { cursor: pointer; }
    .tr-list + .tr-item { margin-top: 8px; }
    .tr-welcome .tr-welcome-inner { display: flex; }
  `
  assert.deepEqual(validateBuiltStylesCss(validScoped, 'dist/list.css'), [])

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

  // Quoted opening brace vs. normal control string must both report the trailing global `body` selector
  const withQuotedOpenBrace = `.tr-list::before { content: "{"; } body { margin: 0; }`
  const withControlString = `.tr-list::before { content: "x"; } body { margin: 0; }`
  assert.ok(validateBuiltStylesCss(withQuotedOpenBrace, 'dist/open-brace.css').some((v) => v.includes('"body"')))
  assert.ok(validateBuiltStylesCss(withControlString, 'dist/control.css').some((v) => v.includes('"body"')))
})
