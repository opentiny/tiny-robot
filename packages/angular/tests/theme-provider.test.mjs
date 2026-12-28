import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import '@angular/compiler'
import { Component, getPlatform, provideZonelessChangeDetection, signal } from '@angular/core'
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
    getPlatform()?.destroy()
    dom.window.close()
  }
})

test('persists projected ngOnInit changes alongside restored fields in Zoneless mode', async () => {
  const dom = new JSDOM('<app-theme-test></app-theme-test>', { url: 'https://example.test' })
  globalThis.window = dom.window
  globalThis.document = dom.window.document
  const query = new dom.window.EventTarget()
  query.matches = true
  dom.window.matchMedia = () => query
  const storage = dom.window.localStorage
  storage.setItem('bound', '{"theme":"forest","colorMode":"light"}')
  storage.setItem('declined', '{"theme":"forest","colorMode":"auto"}')
  storage.setItem('init', '{"theme":"forest"}')

  class InitialToggle {
    theme = useTheme()
    ngOnInit() {
      this.theme.toggleColorMode()
    }
  }
  Component({ selector: 'app-initial-toggle', template: '' })(InitialToggle)

  class Consumer {
    theme = useTheme()
    ngOnInit() {
      this.theme.setColorMode('dark')
    }
  }
  Component({ selector: 'app-consumer', template: '' })(Consumer)
  class App {
    colorMode = signal('light')
    storage = storage
    mounted = signal(true)
    initialize = true
  }
  Component({
    selector: 'app-theme-test',
    imports: [TrThemeProviderComponent, Consumer, InitialToggle],
    template: `
      <section id="auto">
        <tr-theme-provider targetElement="#auto" [storage]="storage" storageKey="auto">
          <app-initial-toggle />
        </tr-theme-provider>
      </section>
      <section id="bound">
        @if (initialize) {
          <tr-theme-provider [(colorMode)]="colorMode" targetElement="#bound" [storage]="storage" storageKey="bound">
            <app-consumer />
          </tr-theme-provider>
        } @else {
          <tr-theme-provider targetElement="#bound" [storage]="storage" storageKey="bound" />
        }
      </section>
      <section id="declined">
        <tr-theme-provider colorMode="light" targetElement="#declined" [storage]="storage" storageKey="declined">
          <app-consumer />
        </tr-theme-provider>
      </section>
      @if (mounted()) {
        <tr-theme-provider #provider [storage]="storage" storageKey="init" defaultColorMode="light">
          @if (initialize) { <app-consumer /> }
          <output>{{ provider.currentTheme() }}/{{ provider.currentColorMode() }}</output>
        </tr-theme-provider>
      }
    `,
  })(App)
  const app = await bootstrapApplication(App, { providers: [provideZonelessChangeDetection()] })
  try {
    const check = () => {
      assert.equal(document.querySelector('#auto').dataset.trColorMode, 'light')
      assert.deepEqual(JSON.parse(storage.getItem('auto')), { colorMode: 'light' })
      assert.equal(document.querySelector('#bound').dataset.trColorMode, 'dark')
      assert.equal(document.querySelector('#bound').dataset.trTheme, 'forest')
      assert.deepEqual(JSON.parse(storage.getItem('bound')), { theme: 'forest', colorMode: 'dark' })
      assert.equal(document.querySelector('#declined').dataset.trColorMode, 'light')
      assert.deepEqual(JSON.parse(storage.getItem('declined')), { theme: 'forest', colorMode: 'auto' })
      assert.equal(document.querySelector('output').textContent, 'forest/dark')
      assert.equal(document.documentElement.dataset.trTheme, 'forest')
      assert.equal(document.documentElement.dataset.trColorMode, 'dark')
      assert.deepEqual(JSON.parse(storage.getItem('init')), { theme: 'forest', colorMode: 'dark' })
    }
    await app.whenStable()
    check()
    const host = app.components[0].instance
    assert.equal(host.colorMode(), 'dark')
    host.mounted.set(false)
    await app.whenStable()
    host.initialize = false
    host.mounted.set(true)
    await app.whenStable()
    check()
  } finally {
    app.destroy()
    getPlatform()?.destroy()
    dom.window.close()
  }
})
