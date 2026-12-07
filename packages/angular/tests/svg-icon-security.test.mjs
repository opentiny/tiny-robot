import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import '@angular/compiler'
import 'zone.js'
import { Component, provideZoneChangeDetection } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/raw'
import { TrSvgIconDirective, isRawSvgIconDescriptor } from '../dist/fesm2022/opentiny-tiny-robot-angular.mjs'

test('F004: rejects untrusted plain JSON SVG descriptors and strips dangerous SVG nodes/attrs', async () => {
  const dom = new JSDOM('<!doctype html><html><body><app-sec></app-sec></body></html>', {
    url: 'http://localhost/',
    runScripts: 'outside-only',
  })

  globalThis.window = dom.window
  globalThis.document = dom.window.document
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.SVGSVGElement = dom.window.SVGSVGElement
  globalThis.Element = dom.window.Element
  globalThis.Node = dom.window.Node
  globalThis.DOMParser = dom.window.DOMParser
  globalThis.getComputedStyle = dom.window.getComputedStyle
  globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0)

  const forgedPlainJson = {
    name: 'EvilIcon',
    attrs: { onload: 'globalThis.__xssTriggered = true', viewBox: '0 0 16 16' },
    innerHtml:
      '<foreignObject><img src="x" onerror="globalThis.__xssTriggered = true" /></foreignObject><script>globalThis.__xssTriggered = true</script><path d="M0 0h16v16H0z" onclick="globalThis.__xssTriggered = true"/>',
    markup: '',
  }

  // 1. Plain JSON descriptor without build-time brand symbol MUST be rejected
  assert.equal(isRawSvgIconDescriptor(forgedPlainJson), false)
  assert.equal(isRawSvgIconDescriptor(IconDeepseek), true)

  // 2. Even if someone attaches the brand symbol, TrSvgIconDirective's SVG sanitizer strips unsafe tags & event attrs
  const brandedMalicious = {
    ...forgedPlainJson,
    [Symbol.for('@opentiny/tiny-robot-svgs/raw-icon')]: true,
  }

  class SecComponent {
    untrusted = forgedPlainJson
    brandedMalicious = brandedMalicious
    trusted = IconDeepseek
  }

  Component({
    selector: 'app-sec',
    standalone: true,
    imports: [TrSvgIconDirective],
    template: `
      <svg data-testid="untrusted" [trSvgIcon]="untrusted"></svg>
      <svg data-testid="sanitized" [trSvgIcon]="brandedMalicious"></svg>
      <svg data-testid="trusted" [trSvgIcon]="trusted"></svg>
    `,
  })(SecComponent)

  let appRef
  try {
    appRef = await bootstrapApplication(SecComponent, {
      providers: [provideZoneChangeDetection()],
    })

    const untrustedEl = dom.window.document.querySelector('[data-testid="untrusted"]')
    assert.equal(untrustedEl.innerHTML, '')
    assert.equal(untrustedEl.getAttribute('onload'), null)

    const sanitizedEl = dom.window.document.querySelector('[data-testid="sanitized"]')
    assert.equal(sanitizedEl.getAttribute('onload'), null)
    assert.equal(sanitizedEl.querySelector('foreignObject'), null)
    assert.equal(sanitizedEl.querySelector('script'), null)
    assert.equal(sanitizedEl.querySelector('img'), null)
    const pathEl = sanitizedEl.querySelector('path')
    assert.ok(pathEl)
    assert.equal(pathEl.getAttribute('onclick'), null)

    const trustedEl = dom.window.document.querySelector('[data-testid="trusted"]')
    assert.ok(trustedEl.querySelector('path'))
    assert.equal(globalThis.__xssTriggered, undefined)
  } finally {
    appRef?.destroy()
    dom.window.close()
  }
})
