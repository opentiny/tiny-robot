import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import '@angular/compiler'
import { Component, provideZonelessChangeDetection, signal } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import { IconDeepseek, IconErrorFilled, IconLogo } from '@opentiny/tiny-robot-svgs/raw'
import { TrSvgIconDirective, isRawSvgIconDescriptor } from '../dist/fesm2022/opentiny-tiny-robot-angular.mjs'

test('F004: sanitizes SVG descriptors, preserves titles/namespaces/safe raster images, and rejects unsafe payloads', async () => {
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
      '<foreignObject><img src="x" onerror="globalThis.__xssTriggered = true" /></foreignObject><script>globalThis.__xssTriggered = true</script><image xlink:href="https://evil.example/tracker.png" /><image href="data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=" /><animate attributeName="href" to="javascript:alert(1)" /><g filter="URL(\'https://evil.example/filter#f\')" clip-path="url(https://evil.example/clip)" style="fill: \\75rl(https://evil.example/escaped)"><path d="M0 0h16v16H0z" fill="url(https://evil.example/paint)" onclick="globalThis.__xssTriggered = true"/></g>',
    markup: '',
  }

  // 1. Plain JSON descriptor without build-time brand symbol MUST be rejected
  assert.equal(isRawSvgIconDescriptor(forgedPlainJson), false)
  assert.equal(isRawSvgIconDescriptor(IconDeepseek), true)

  // 2. Even if someone attaches the brand symbol, TrSvgIconDirective's SVG sanitizer strips unsafe tags, event attrs & unsafe URLs
  const brandedMalicious = {
    ...forgedPlainJson,
    [Symbol.for('@opentiny/tiny-robot-svgs/raw-icon')]: true,
  }

  const brandedCommentInjection = {
    name: 'CommentBreakIcon',
    attrs: { viewBox: '0 0 16 16', style: 'fill:red/*;flex:none' },
    innerHtml: '<path d="M0 0h16v16H0z" />',
    markup: '',
    [Symbol.for('@opentiny/tiny-robot-svgs/raw-icon')]: true,
  }

  class SecComponent {
    untrusted = forgedPlainJson
    brandedMalicious = brandedMalicious
    brandedCommentInjection = brandedCommentInjection
    trusted = IconDeepseek
    logo = IconLogo
    swappable = signal(IconDeepseek)
    dynamicLineHeight = signal(null)
  }

  Component({
    selector: 'app-sec',
    imports: [TrSvgIconDirective],
    template: `
      <svg data-testid="untrusted" [trSvgIcon]="untrusted"></svg>
      <svg data-testid="sanitized" [trSvgIcon]="brandedMalicious"></svg>
      <svg data-testid="comment-injection" [trSvgIcon]="brandedCommentInjection"></svg>
      <svg data-testid="trusted" style="width: 24px; height: 24px;" [trSvgIcon]="trusted"></svg>
      <svg data-testid="logo" [trSvgIcon]="logo"></svg>
      <svg data-testid="swappable" [style.line-height]="dynamicLineHeight()" [trSvgIcon]="swappable()"></svg>
    `,
  })(SecComponent)

  let appRef
  try {
    appRef = await bootstrapApplication(SecComponent, {
      providers: [provideZonelessChangeDetection()],
    })
    await appRef.whenStable()

    const untrustedEl = dom.window.document.querySelector('[data-testid="untrusted"]')
    assert.equal(untrustedEl.innerHTML, '')
    assert.equal(untrustedEl.getAttribute('onload'), null)

    const sanitizedEl = dom.window.document.querySelector('[data-testid="sanitized"]')
    assert.equal(sanitizedEl.getAttribute('onload'), null)
    assert.equal(sanitizedEl.querySelector('foreignObject'), null)
    assert.equal(sanitizedEl.querySelector('script'), null)
    assert.equal(sanitizedEl.querySelector('img'), null)
    for (const imgEl of sanitizedEl.querySelectorAll('image')) {
      assert.equal(imgEl.getAttribute('href'), null)
      assert.equal(imgEl.getAttribute('xlink:href'), null)
      assert.equal(imgEl.getAttributeNS('http://www.w3.org/1999/xlink', 'href'), null)
    }
    const pathEl = sanitizedEl.querySelector('path')
    assert.ok(pathEl)
    assert.equal(pathEl.getAttribute('onclick'), null)
    assert.equal(pathEl.getAttribute('fill'), null)
    assert.equal(sanitizedEl.querySelector('animate'), null)
    const gEl = sanitizedEl.querySelector('g')
    assert.ok(gEl)
    assert.equal(gEl.getAttribute('filter'), null)
    assert.equal(gEl.getAttribute('clip-path'), null)
    assert.equal(gEl.getAttribute('style'), null)

    // 3. Comment delimiters in descriptor attrs.style are rejected and never corrupt subsequent shared rules
    const commentInjEl = dom.window.document.querySelector('[data-testid="comment-injection"]')
    const sharedStyleEl = dom.window.document.querySelector('style[data-tr-svg-icon-defaults]')
    assert.ok(sharedStyleEl)
    assert.ok(!sharedStyleEl.textContent.includes('/*'), 'Shared SVG stylesheet must not contain CSS comment delimiters')
    assert.equal(dom.window.getComputedStyle(commentInjEl).flex, '0 0 auto')

    // 4. Trusted icon preserves <title> text node and cascades descriptor style without clobbering consumer inline style
    const trustedEl = dom.window.document.querySelector('[data-testid="trusted"]')
    assert.ok(trustedEl.querySelector('path'))
    assert.equal(trustedEl.style.width, '24px')
    assert.equal(trustedEl.style.height, '24px')
    assert.equal(dom.window.getComputedStyle(trustedEl).lineHeight, '1')
    const titleEl = trustedEl.querySelector('title')
    if (titleEl) {
      assert.ok(titleEl.textContent.trim().length > 0, 'Expected <title> text node to be preserved')
    }

    // 4. Image-backed branded icon (IconLogo) preserves pattern, safe PNG image, and xlink namespace on <use>
    const logoEl = dom.window.document.querySelector('[data-testid="logo"]')
    assert.ok(logoEl.querySelector('pattern'), 'Expected <pattern> to be preserved for IconLogo')
    const logoImage = logoEl.querySelector('image')
    assert.ok(logoImage, 'Expected <image> to be preserved for IconLogo')
    const imageHref =
      logoImage.getAttributeNS('http://www.w3.org/1999/xlink', 'href') ?? logoImage.getAttribute('href') ?? ''
    assert.ok(imageHref.startsWith('data:image/png;base64,'), 'Expected safe PNG data URL on IconLogo <image>')
    const logoUse = logoEl.querySelector('use')
    assert.ok(logoUse, 'Expected <use> to be preserved for IconLogo')
    assert.ok(
      logoUse.getAttributeNS('http://www.w3.org/1999/xlink', 'href')?.startsWith('#'),
      'Expected xlink:href namespace to be preserved on <use>',
    )

    assert.equal(globalThis.__xssTriggered, undefined)

    // 5. Switching icons preserves host inline styles even when host writes the exact same value ('1') as the descriptor
    const compInstance = appRef.components[0].instance
    const swappableEl = dom.window.document.querySelector('[data-testid="swappable"]')
    assert.equal(dom.window.getComputedStyle(swappableEl).lineHeight, '1')
    assert.equal(swappableEl.style.lineHeight, '')
    compInstance.dynamicLineHeight.set('1')
    await appRef.whenStable()
    assert.equal(swappableEl.style.lineHeight, '1')
    compInstance.swappable.set(IconErrorFilled)
    await appRef.whenStable()
    assert.equal(swappableEl.style.lineHeight, '1')
    assert.equal(swappableEl.getAttribute('data-tr-svg-style'), null)
    assert.equal(swappableEl.style.cssText.trim(), 'line-height: 1;')
  } finally {
    appRef?.destroy()
    dom.window.close()
  }
})
