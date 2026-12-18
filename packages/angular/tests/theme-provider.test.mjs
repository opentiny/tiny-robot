import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import '@angular/compiler'
import { Component, provideZonelessChangeDetection, signal } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import {
  TrIconButtonDirective,
  TrThemeProviderComponent,
  useTheme,
} from '../dist/fesm2022/opentiny-tiny-robot-angular.mjs'

test('updates only the nearest theme target in a Zoneless application', async () => {
  const dom = new JSDOM('<app-theme-test></app-theme-test>', { url: 'https://example.test' })
  globalThis.window = dom.window
  globalThis.document = dom.window.document
  const mediaQuery = new dom.window.EventTarget()
  mediaQuery.matches = false
  dom.window.matchMedia = () => mediaQuery

  class ToggleButton {
    theme = useTheme()
  }
  Component({
    selector: 'app-theme-toggle',
    imports: [TrIconButtonDirective],
    template: `<button trIconButton (click)="theme.toggleColorMode()">{{ theme.resolvedColorMode() }}</button>`,
  })(ToggleButton)

  class App {
    showInner = signal(true)
  }
  Component({
    selector: 'app-theme-test',
    imports: [TrThemeProviderComponent, ToggleButton],
    template: `
      <section id="outer">
        <tr-theme-provider targetElement="#outer">
          <app-theme-toggle />
          @if (showInner()) {
            <section id="inner">
              <tr-theme-provider targetElement="#inner" defaultColorMode="dark">
                <app-theme-toggle />
              </tr-theme-provider>
            </section>
          }
        </tr-theme-provider>
      </section>
    `,
  })(App)

  const app = await bootstrapApplication(App, { providers: [provideZonelessChangeDetection()] })
  try {
    await app.whenStable()
    const mode = (id) => document.getElementById(id)?.getAttribute('data-tr-color-mode')
    assert.equal(mode('outer'), 'light')
    assert.equal(mode('inner'), 'dark')
    document.querySelector('#inner button').click()
    await app.whenStable()
    assert.equal(mode('inner'), 'light')

    app.components[0].instance.showInner.set(false)
    mediaQuery.matches = true
    mediaQuery.dispatchEvent(Object.assign(new dom.window.Event('change'), { matches: true }))
    await app.whenStable()
    assert.equal(mode('outer'), 'dark')
    assert.equal(document.querySelector('#outer button').textContent, 'dark')
  } finally {
    app.destroy()
    dom.window.close()
  }
})
