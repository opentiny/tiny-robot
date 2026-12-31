import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import '@angular/compiler'
import { Component, getPlatform, provideZonelessChangeDetection, signal } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import { createI18nStore } from '@opentiny/tiny-robot-core/i18n'
import enUS from '@opentiny/tiny-robot-core/locales/en-US'
import zhCN from '@opentiny/tiny-robot-core/locales/zh-CN'
import {
  TrConfigDirective,
  TrModelSelectorComponent,
  injectLocale,
  provideTinyRobotConfig,
} from '../dist/fesm2022/opentiny-tiny-robot-angular.mjs'

const sampleZhCN = Object.freeze({
  locale: 'zh-CN',
  messages: Object.freeze({
    sample: Object.freeze({
      placeholder: '选择模型',
      searchPlaceholder: '搜索模型',
    }),
  }),
})

const sampleEnUS = Object.freeze({
  locale: 'en-US',
  messages: Object.freeze({
    sample: Object.freeze({
      placeholder: 'Select model',
      searchPlaceholder: 'Search models',
    }),
  }),
})

function setupDom(html = '<!doctype html><html><body><app-host></app-host></body></html>') {
  const dom = new JSDOM(html, { url: 'http://localhost/' })
  globalThis.window = dom.window
  globalThis.document = dom.window.document
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.SVGSVGElement = dom.window.SVGSVGElement
  globalThis.Element = dom.window.Element
  globalThis.Node = dom.window.Node
  globalThis.DOMParser = dom.window.DOMParser
  globalThis.getComputedStyle = dom.window.getComputedStyle
  globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0)
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id)
  return dom
}

class LocaleConsumerComponent {
  locale = injectLocale()
}
Component({
  selector: 'app-locale-consumer',
  template: `
    <div
      class="locale-probe"
      [attr.lang]="locale().domLang ?? null"
      [attr.dir]="locale().domDir ?? null"
    >
      <span class="probe-locale">{{ locale().locale }}</span>
      <span class="probe-placeholder">{{ locale().t('sample.placeholder') }}</span>
      <span class="probe-search">{{ locale().t('sample.searchPlaceholder') }}</span>
    </div>
  `,
})(LocaleConsumerComponent)

test('defaults to zh-CN without writing DOM lang/dir, and updates immediately under Zoneless when locale/dir changes', async () => {
  const dom = setupDom()

  class HostComponent {
    locale = signal('zh-CN')
    dir = signal('inherit')
    locales = [sampleZhCN, sampleEnUS]
  }
  Component({
    selector: 'app-host',
    imports: [TrConfigDirective, LocaleConsumerComponent],
    template: `
      <div data-testid="default-scope">
        <app-locale-consumer />
      </div>
      <div [trConfig]="{ locale: locale(), locales: locales, dir: dir() }" data-testid="dynamic-scope">
        <app-locale-consumer />
      </div>
    `,
  })(HostComponent)

  let appRef
  try {
    appRef = await bootstrapApplication(HostComponent, {
      providers: [provideZonelessChangeDetection()],
    })
    await appRef.whenStable()

    // 1. Default unconfigured path: zh-CN, zero lang/dir attributes
    const defaultProbe = dom.window.document.querySelector('[data-testid="default-scope"] .locale-probe')
    assert.equal(defaultProbe.querySelector('.probe-locale').textContent.trim(), 'zh-CN')
    assert.equal(defaultProbe.getAttribute('lang'), null)
    assert.equal(defaultProbe.getAttribute('dir'), null)

    // 2. Dynamic [trConfig] with dir="inherit" omits dir attribute
    const dynamicProbe = dom.window.document.querySelector('[data-testid="dynamic-scope"] .locale-probe')
    assert.equal(dynamicProbe.querySelector('.probe-placeholder').textContent.trim(), '选择模型')
    assert.equal(dynamicProbe.getAttribute('lang'), 'zh-CN')
    assert.equal(dynamicProbe.getAttribute('dir'), null)

    // Switch locale and dir dynamically under Zoneless
    const host = appRef.components[0].instance
    host.locale.set('en-US')
    host.dir.set('rtl')
    await appRef.whenStable()

    assert.equal(dynamicProbe.querySelector('.probe-placeholder').textContent.trim(), 'Select model')
    assert.equal(dynamicProbe.querySelector('.probe-search').textContent.trim(), 'Search models')
    assert.equal(dynamicProbe.getAttribute('lang'), 'en-US')
    assert.equal(dynamicProbe.getAttribute('dir'), 'rtl')

    // Switch dir back to 'inherit' removes DOM dir attribute
    host.dir.set('inherit')
    await appRef.whenStable()
    assert.equal(dynamicProbe.getAttribute('dir'), null)
  } finally {
    appRef?.destroy()
    getPlatform()?.destroy()
    dom.window.close()
  }
})

test('supports provideTinyRobotConfig, nested [trConfig], dual-instance isolation, and read-only injectLocale()', async () => {
  const dom = setupDom()
  const externalStore = createI18nStore({ locale: 'en-US', locales: [sampleZhCN, sampleEnUS] })
  let observedLocaleApi = null

  class ProbeComponent {
    locale = injectLocale()
    constructor() {
      observedLocaleApi = this.locale
    }
  }
  Component({
    selector: 'app-probe',
    template: `<span data-testid="probe-locale">{{ locale().locale }}</span>`,
  })(ProbeComponent)

  class HostComponent {
    store = externalStore
    mountExternal = signal(true)
  }
  Component({
    selector: 'app-host',
    imports: [ProbeComponent, TrConfigDirective, LocaleConsumerComponent],
    template: `
      <app-probe />
      <div data-testid="root-scoped">
        <app-locale-consumer />
      </div>
      <div [trConfig]="{ messages: { sample: { placeholder: 'Nested Override' } } }" data-testid="nested-override">
        <app-locale-consumer />
      </div>
      <div [trConfig]="{ locale: 'zh-CN' }" data-testid="nested-locked">
        <app-locale-consumer />
      </div>
      @if (mountExternal()) {
        <div [trConfig]="{ i18n: store }" data-testid="external-scoped">
          <app-locale-consumer />
        </div>
      }
    `,
  })(HostComponent)

  let appRef
  try {
    appRef = await bootstrapApplication(HostComponent, {
      providers: [
        provideZonelessChangeDetection(),
        provideTinyRobotConfig({ locale: 'en-US', locales: [sampleZhCN, sampleEnUS] }),
      ],
    })
    await appRef.whenStable()

    // injectLocale() returns strictly read-only Signal<LocaleView> (no .set(), no setLocale())
    assert.equal(typeof observedLocaleApi, 'function')
    assert.equal(typeof observedLocaleApi.set, 'undefined')
    assert.equal(typeof observedLocaleApi().setLocale, 'undefined')
    assert.equal(dom.window.document.querySelector('[data-testid="probe-locale"]').textContent.trim(), 'en-US')

    // Root provideTinyRobotConfig applies en-US
    assert.equal(
      dom.window.document.querySelector('[data-testid="root-scoped"] .probe-placeholder').textContent.trim(),
      'Select model',
    )

    // Nested messages-only inherits en-US while overriding placeholder
    assert.equal(
      dom.window.document.querySelector('[data-testid="nested-override"] .probe-placeholder').textContent.trim(),
      'Nested Override',
    )
    assert.equal(
      dom.window.document.querySelector('[data-testid="nested-override"] .probe-search').textContent.trim(),
      'Search models',
    )

    // Nested locked zh-CN stays zh-CN inside en-US parent (dual-instance isolation)
    assert.equal(
      dom.window.document.querySelector('[data-testid="nested-locked"] .probe-placeholder').textContent.trim(),
      '选择模型',
    )

    // External I18nSource updates reactively and is NOT disposed when directive unmounts
    assert.equal(
      dom.window.document.querySelector('[data-testid="external-scoped"] .probe-placeholder').textContent.trim(),
      'Select model',
    )
    externalStore.setLocale('zh-CN')
    await appRef.whenStable()
    assert.equal(
      dom.window.document.querySelector('[data-testid="external-scoped"] .probe-placeholder').textContent.trim(),
      '选择模型',
    )

    appRef.components[0].instance.mountExternal.set(false)
    await appRef.whenStable()
    externalStore.setLocale('en-US')
    assert.equal(externalStore.getSnapshot().locale, 'en-US')
  } finally {
    externalStore.dispose()
    appRef?.destroy()
    getPlatform()?.destroy()
    dom.window.close()
  }
})

test('provideTinyRobotConfig handles synchronously notifying and lazy-initializing I18nSource in both static and factory forms without NG0600', async () => {
  const createSyncNotifyingSource = (initialLocale, onSubscribeLocale) => {
    const inner = createI18nStore({ locale: initialLocale, locales: [sampleZhCN, sampleEnUS] })
    return {
      inner,
      source: {
        getSnapshot: () => inner.getSnapshot(),
        subscribe: (listener) => {
          const unsub = inner.subscribe(listener)
          if (onSubscribeLocale) {
            inner.setLocale(onSubscribeLocale)
          }
          // Synchronously notify immediately during subscribe()
          listener()
          return unsub
        },
      },
    }
  }

  // 1. Factory form with synchronously notifying source + dynamic source switch
  {
    const dom = setupDom()
    const first = createSyncNotifyingSource('zh-CN', 'en-US')
    const second = createSyncNotifyingSource('en-US', 'zh-CN')
    const activeSource = signal(first.source)

    class ProbeComponent {
      locale = injectLocale()
    }
    Component({
      selector: 'app-host',
      template: `<span data-testid="factory-locale">{{ locale().locale }}|{{ locale().t('sample.placeholder') }}</span>`,
    })(ProbeComponent)

    let appRef
    try {
      appRef = await bootstrapApplication(ProbeComponent, {
        providers: [provideZonelessChangeDetection(), provideTinyRobotConfig(() => ({ i18n: activeSource() }))],
      })
      await appRef.whenStable()

      const el = dom.window.document.querySelector('[data-testid="factory-locale"]')
      assert.equal(el.textContent.trim(), 'en-US|Select model')

      // Switch dynamically to a second synchronously notifying source
      activeSource.set(second.source)
      await appRef.whenStable()
      assert.equal(el.textContent.trim(), 'zh-CN|选择模型')

      // Subsequent updates on the second source still propagate
      second.inner.setLocale('en-US')
      await appRef.whenStable()
      assert.equal(el.textContent.trim(), 'en-US|Select model')
    } finally {
      first.inner.dispose()
      second.inner.dispose()
      appRef?.destroy()
      getPlatform()?.destroy()
      dom.window.close()
    }
  }

  // 2. Static form with source that mutates locale inside subscribe() BEFORE registering listener
  {
    const dom = setupDom()
    const inner = createI18nStore({ locale: 'zh-CN', locales: [sampleZhCN, sampleEnUS] })
    const lazyInitSource = {
      getSnapshot: () => inner.getSnapshot(),
      subscribe: (listener) => {
        inner.setLocale('en-US')
        const unsub = inner.subscribe(listener)
        listener()
        return unsub
      },
    }

    class StaticProbeComponent {
      locale = injectLocale()
    }
    Component({
      selector: 'app-host',
      template: `<span data-testid="static-locale">{{ locale().locale }}|{{ locale().t('sample.placeholder') }}</span>`,
    })(StaticProbeComponent)

    let appRef
    try {
      appRef = await bootstrapApplication(StaticProbeComponent, {
        providers: [provideZonelessChangeDetection(), provideTinyRobotConfig({ i18n: lazyInitSource })],
      })
      await appRef.whenStable()

      const el = dom.window.document.querySelector('[data-testid="static-locale"]')
      assert.equal(el.textContent.trim(), 'en-US|Select model')
    } finally {
      inner.dispose()
      appRef?.destroy()
      getPlatform()?.destroy()
      dom.window.close()
    }
  }

  // 3. Silent lazy-initializing source (mutates locale before registering listener, NO notify)
  //    AND intervening mutation between a cached view read and the subscribing effect across
  //    static provider, factory source switch, and [trConfig] directive.
  const createSilentLazySource = (initialLocale, onSubscribeLocale) => {
    const inner = createI18nStore({ locale: initialLocale, locales: [sampleZhCN, sampleEnUS] })
    return {
      inner,
      source: {
        getSnapshot: () => inner.getSnapshot(),
        subscribe: (listener) => {
          if (onSubscribeLocale) {
            inner.setLocale(onSubscribeLocale)
          }
          return inner.subscribe(listener)
        },
      },
    }
  }

  // 3a. Static provider with silent lazy-init source (no notify)
  {
    const dom = setupDom()
    const silent = createSilentLazySource('zh-CN', 'en-US')

    class SilentStaticHost {
      locale = injectLocale()
    }
    Component({
      selector: 'app-host',
      template: `<span data-testid="silent-static">{{ locale().locale }}</span>`,
    })(SilentStaticHost)

    let appRef
    try {
      appRef = await bootstrapApplication(SilentStaticHost, {
        providers: [provideZonelessChangeDetection(), provideTinyRobotConfig({ i18n: silent.source })],
      })
      await appRef.whenStable()
      assert.equal(dom.window.document.querySelector('[data-testid="silent-static"]').textContent.trim(), 'en-US')
    } finally {
      silent.inner.dispose()
      appRef?.destroy()
      getPlatform()?.destroy()
      dom.window.close()
    }
  }

  // 3b. Factory source switch & [trConfig] directive: view read caches B before effect subscribes,
  //     and B mutates before effect runs -> unconditional invalidation refreshes both views!
  {
    const dom = setupDom()
    const sourceA = createI18nStore({ locale: 'zh-CN', locales: [sampleZhCN, sampleEnUS] })
    const sourceB = createI18nStore({ locale: 'en-US', locales: [sampleZhCN, sampleEnUS] })
    const directiveB = createSilentLazySource('en-US', 'zh-CN')
    const activeFactorySource = signal(sourceA)

    let factoryLocaleSig = null
    let directivePreEffectLocale = null

    class DirectiveProbe {
      locale = injectLocale()
      ngOnInit() {
        // Runs during initial CD before TrConfigDirective's effect() subscribes to directiveB.source.
        directivePreEffectLocale = this.locale().locale
      }
    }
    Component({
      selector: 'app-dir-probe',
      template: `<span data-testid="dir-locale">{{ locale().locale }}</span>`,
    })(DirectiveProbe)

    class SwitchHost {
      locale = injectLocale()
      dirSource = directiveB.source
      constructor() {
        factoryLocaleSig = this.locale
      }
    }
    Component({
      selector: 'app-host',
      imports: [TrConfigDirective, DirectiveProbe],
      template: `
        <span data-testid="fac-locale">{{ locale().locale }}</span>
        <div [trConfig]="{ i18n: dirSource }">
          <app-dir-probe />
        </div>
      `,
    })(SwitchHost)

    let appRef
    try {
      appRef = await bootstrapApplication(SwitchHost, {
        providers: [provideZonelessChangeDetection(), provideTinyRobotConfig(() => ({ i18n: activeFactorySource() }))],
      })
      await appRef.whenStable()

      // Directive read 'en-US' before effect subscribed; subscribe silently changed to 'zh-CN' without notify,
      // and unconditional invalidation caught up the DOM to 'zh-CN'!
      assert.equal(directivePreEffectLocale, 'en-US')
      assert.equal(dom.window.document.querySelector('[data-testid="dir-locale"]').textContent.trim(), 'zh-CN')
      assert.equal(dom.window.document.querySelector('[data-testid="fac-locale"]').textContent.trim(), 'zh-CN')

      // Switch factory to sourceB, read computed BEFORE effect runs (caches 'en-US'), then mutate sourceB to 'zh-CN'
      activeFactorySource.set(sourceB)
      assert.equal(factoryLocaleSig().locale, 'en-US')
      sourceB.setLocale('zh-CN')

      await appRef.whenStable()
      assert.equal(dom.window.document.querySelector('[data-testid="fac-locale"]').textContent.trim(), 'zh-CN')
    } finally {
      sourceA.dispose()
      sourceB.dispose()
      directiveB.inner.dispose()
      appRef?.destroy()
      getPlatform()?.destroy()
      dom.window.close()
    }
  }
})

const MODELS = [
  { id: 'alpha', label: 'Alpha model', description: 'Fast model' },
  { id: 'beta', label: 'Beta model', description: 'Reasoning model' },
]

test('defaults to zh-CN without writing DOM lang/dir, and updates immediately under Zoneless when locale/dir changes while open', async () => {
  const dom = setupDom()

  class HostComponent {
    models = MODELS
    locale = signal('zh-CN')
    dir = signal('inherit')
    locales = [zhCN, enUS]
  }
  Component({
    selector: 'app-host',
    imports: [TrConfigDirective, TrModelSelectorComponent],
    template: `
      <div data-testid="default-selector">
        <tr-model-selector [models]="models" [searchable]="true" />
      </div>
      <div [trConfig]="{ locale: locale(), locales: locales, dir: dir() }" data-testid="dynamic-selector">
        <tr-model-selector [models]="models" [searchable]="true" />
      </div>
    `,
  })(HostComponent)

  let appRef
  try {
    appRef = await bootstrapApplication(HostComponent, {
      providers: [provideZonelessChangeDetection()],
    })
    await appRef.whenStable()

    // 1. Default unconfigured path: zh-CN, zero lang/dir attributes
    const defaultRoot = dom.window.document.querySelector('[data-testid="default-selector"] .tr-model-selector')
    const defaultTrigger = defaultRoot.querySelector('button')
    assert.equal(defaultTrigger.getAttribute('aria-label'), '选择模型')
    assert.equal(defaultRoot.getAttribute('lang'), null)
    assert.equal(defaultRoot.getAttribute('dir'), null)

    // 2. Dynamic [trConfig] with dir="inherit" omits dir attribute
    const dynamicRoot = dom.window.document.querySelector('[data-testid="dynamic-selector"] .tr-model-selector')
    const dynamicTrigger = dynamicRoot.querySelector('button')
    assert.equal(dynamicTrigger.getAttribute('aria-label'), '选择模型')
    assert.equal(dynamicRoot.getAttribute('lang'), 'zh-CN')
    assert.equal(dynamicRoot.getAttribute('dir'), null)

    // Open dropdown and type non-matching query
    dynamicTrigger.click()
    await appRef.whenStable()
    const wrapper = dom.window.document.querySelector('.tr-model-selector__dropdown-wrapper')
    assert.ok(wrapper)
    assert.equal(wrapper.getAttribute('lang'), 'zh-CN')
    assert.equal(wrapper.getAttribute('dir'), null)

    const searchInput = wrapper.querySelector('[data-model-selector-search-input]')
    searchInput.value = 'no-match'
    searchInput.dispatchEvent(new dom.window.Event('input'))
    await appRef.whenStable()
    assert.equal(wrapper.querySelector('[role="status"]').textContent.trim(), '暂无可用模型')

    // Switch locale and dir dynamically under Zoneless while open
    const host = appRef.components[0].instance
    host.locale.set('en-US')
    host.dir.set('rtl')
    await appRef.whenStable()

    assert.equal(dynamicTrigger.getAttribute('aria-expanded'), 'true')
    assert.equal(dynamicTrigger.getAttribute('aria-label'), 'Select model')
    assert.equal(dynamicRoot.getAttribute('lang'), 'en-US')
    assert.equal(dynamicRoot.getAttribute('dir'), 'rtl')
    assert.equal(wrapper.getAttribute('lang'), 'en-US')
    assert.equal(wrapper.getAttribute('dir'), 'rtl')
    assert.equal(searchInput.value, 'no-match')
    assert.equal(searchInput.getAttribute('placeholder'), 'Search models')
    assert.equal(wrapper.querySelector('[role="status"]').textContent.trim(), 'No available models')

    // Switch dir back to 'inherit' removes DOM dir attribute
    host.dir.set('inherit')
    await appRef.whenStable()
    assert.equal(dynamicRoot.getAttribute('dir'), null)
    assert.equal(wrapper.getAttribute('dir'), null)
  } finally {
    appRef?.destroy()
    getPlatform()?.destroy()
    dom.window.close()
  }
})

test('supports provideTinyRobotConfig, nested [trConfig], dual-instance isolation, explicit empty strings, and read-only injectLocale()', async () => {
  const dom = setupDom()
  const externalStore = createI18nStore({ locale: 'en-US', locales: [zhCN, enUS] })
  let observedLocaleApi = null

  class ProbeComponent {
    locale = injectLocale()
    constructor() {
      observedLocaleApi = this.locale
    }
  }
  Component({
    selector: 'app-probe',
    template: `<span data-testid="probe-locale">{{ locale().locale }}</span>`,
  })(ProbeComponent)

  class HostComponent {
    models = MODELS
    store = externalStore
    mountExternal = signal(true)
  }
  Component({
    selector: 'app-host',
    imports: [ProbeComponent, TrConfigDirective, TrModelSelectorComponent],
    template: `
      <app-probe />
      <div data-testid="root-scoped">
        <tr-model-selector [models]="models" [searchable]="true" />
      </div>
      <div [trConfig]="{ messages: { modelSelector: { placeholder: 'Nested Override' } } }" data-testid="nested-override">
        <tr-model-selector [models]="models" [searchable]="true" />
      </div>
      <div [trConfig]="{ locale: 'zh-CN' }" data-testid="nested-locked">
        <tr-model-selector [models]="models" [searchable]="true" />
      </div>
      <div data-testid="empty-string">
        <tr-model-selector [models]="[]" placeholder="" searchPlaceholder="" emptyText="" [searchable]="true" />
      </div>
      @if (mountExternal()) {
        <div [trConfig]="{ i18n: store }" data-testid="external-scoped">
          <tr-model-selector [models]="models" />
        </div>
      }
    `,
  })(HostComponent)

  let appRef
  try {
    appRef = await bootstrapApplication(HostComponent, {
      providers: [provideZonelessChangeDetection(), provideTinyRobotConfig({ locale: 'en-US', locales: [zhCN, enUS] })],
    })
    await appRef.whenStable()

    // injectLocale() returns strictly read-only Signal<LocaleView> (no .set(), no setLocale())
    assert.equal(typeof observedLocaleApi, 'function')
    assert.equal(typeof observedLocaleApi.set, 'undefined')
    assert.equal(typeof observedLocaleApi().setLocale, 'undefined')
    assert.equal(dom.window.document.querySelector('[data-testid="probe-locale"]').textContent.trim(), 'en-US')

    // Root provideTinyRobotConfig applies en-US
    assert.equal(
      dom.window.document.querySelector('[data-testid="root-scoped"] button').getAttribute('aria-label'),
      'Select model',
    )

    // Nested messages-only inherits en-US while overriding placeholder
    const nestedTrigger = dom.window.document.querySelector('[data-testid="nested-override"] button')
    assert.equal(nestedTrigger.getAttribute('aria-label'), 'Nested Override')
    nestedTrigger.click()
    await appRef.whenStable()
    assert.equal(
      dom.window.document.querySelector('[data-model-selector-search-input]').getAttribute('placeholder'),
      'Search models',
    )
    nestedTrigger.click()
    await appRef.whenStable()

    // Nested locked zh-CN stays zh-CN inside en-US parent (dual-instance isolation)
    assert.equal(
      dom.window.document.querySelector('[data-testid="nested-locked"] button').getAttribute('aria-label'),
      '选择模型',
    )

    // Explicit empty strings preserved
    const emptyTrigger = dom.window.document.querySelector('[data-testid="empty-string"] button')
    assert.equal(emptyTrigger.getAttribute('aria-label'), '')
    emptyTrigger.click()
    await appRef.whenStable()
    assert.equal(
      dom.window.document.querySelector('[data-model-selector-search-input]').getAttribute('placeholder'),
      '',
    )
    assert.equal(dom.window.document.querySelector('[role="status"]').textContent.trim(), '')
    emptyTrigger.click()
    await appRef.whenStable()

    // External I18nSource updates reactively and is NOT disposed when directive unmounts
    const extTrigger = dom.window.document.querySelector('[data-testid="external-scoped"] button')
    assert.equal(extTrigger.getAttribute('aria-label'), 'Select model')
    externalStore.setLocale('zh-CN')
    await appRef.whenStable()
    assert.equal(extTrigger.getAttribute('aria-label'), '选择模型')

    appRef.components[0].instance.mountExternal.set(false)
    await appRef.whenStable()
    externalStore.setLocale('en-US')
    assert.equal(externalStore.getSnapshot().locale, 'en-US')
  } finally {
    externalStore.dispose()
    appRef?.destroy()
    getPlatform()?.destroy()
    dom.window.close()
  }
})

test('fills missing selector messages for a strict external store and preserves empty translations', async () => {
  const dom = setupDom()
  const store = createI18nStore({
    locale: enUS,
    defaultPacks: [{ locale: 'zh-CN', messages: { app: { title: '名称' } } }],
    missingKeyBehavior: 'throw',
  })
  class StrictLocaleProbeComponent {
    locale = injectLocale()
    publicMessages() {
      return JSON.stringify([
        this.locale().t('modelSelector.placeholder'),
        this.locale().t('modelSelector.searchPlaceholder'),
        this.locale().t('modelSelector.emptyText'),
      ])
    }
  }
  Component({
    selector: 'app-strict-locale-probe',
    template: `<output data-testid="strict-public-locale">{{ publicMessages() }}</output>`,
  })(StrictLocaleProbeComponent)
  class HostComponent {}
  Component({
    selector: 'app-host',
    imports: [TrModelSelectorComponent, StrictLocaleProbeComponent],
    template: '<app-strict-locale-probe /><tr-model-selector [models]="[]" [searchable]="true" />',
  })(HostComponent)
  let appRef
  try {
    appRef = await bootstrapApplication(HostComponent, {
      providers: [provideZonelessChangeDetection(), provideTinyRobotConfig({ i18n: store })],
    })
    await appRef.whenStable()
    const trigger = dom.window.document.querySelector('button')
    const publicLocale = dom.window.document.querySelector('[data-testid="strict-public-locale"]')
    assert.equal(publicLocale.textContent.trim(), '["Select model","Search models","No available models"]')
    assert.equal(trigger.getAttribute('aria-label'), 'Select model')
    trigger.click()
    await appRef.whenStable()
    store.setLocale('zh-CN')
    await appRef.whenStable()
    assert.equal(trigger.getAttribute('aria-label'), '选择模型')
    assert.equal(publicLocale.textContent.trim(), '["选择模型","搜索模型","暂无可用模型"]')
    assert.equal(
      dom.window.document.querySelector('[data-model-selector-search-input]').getAttribute('placeholder'),
      '搜索模型',
    )
    assert.equal(dom.window.document.querySelector('[role="status"]').textContent.trim(), '暂无可用模型')
    store.setMessages('zh-CN', { modelSelector: { placeholder: '' } })
    await appRef.whenStable()
    assert.equal(trigger.getAttribute('aria-label'), '')
    assert.equal(publicLocale.textContent.trim(), '["","搜索模型","暂无可用模型"]')
  } finally {
    appRef?.destroy()
    store.dispose()
    getPlatform()?.destroy()
    dom.window.close()
  }
})
