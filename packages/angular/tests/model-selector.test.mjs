import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import '@angular/compiler'
import { Component, getPlatform, provideZonelessChangeDetection, signal } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import { IconDeepseek } from '@opentiny/tiny-robot-svgs/raw'
import {
  TrModelSelectorComponent,
  TrModelSelectorEmptyDirective,
  TrModelSelectorFooterDirective,
  TrModelSelectorHeaderDirective,
  TrModelSelectorItemDirective,
  TrModelSelectorTriggerDirective,
} from '../dist/fesm2022/opentiny-tiny-robot-angular.mjs'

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

const MODELS = [
  {
    id: 'alpha',
    label: 'Alpha model',
    description: 'Fast multimodal',
    group: 'Team Alpha',
    icon: IconDeepseek,
    features: [
      { key: 'search', label: '搜索', type: 'switch', defaultValue: false },
      {
        key: 'mode',
        label: '模式',
        type: 'select',
        defaultValue: 'off',
        options: [
          { value: 'off', label: '关闭' },
          { value: 'high', label: '高' },
        ],
      },
    ],
  },
  { id: 'locked', label: 'Locked model', group: 'Team Alpha', disabled: true },
  {
    id: 'beta',
    label: 'Beta model',
    group: 'Team Beta',
    icon: {
      name: 'ForgedIcon',
      attrs: { onload: 'globalThis.__ngXss = true', viewBox: '0 0 16 16' },
      innerHtml: '<script>globalThis.__ngXss = true</script><path d="M0 0h16v16H0z"/>',
      markup: '',
    },
  },
]

test('isolates state per instance under provideZonelessChangeDetection and rejects untrusted SVG icons', async () => {
  const dom = setupDom()

  class HostComponent {
    models = MODELS
  }
  Component({
    selector: 'app-host',
    imports: [TrModelSelectorComponent],
    template: `
      <tr-model-selector data-testid="instance-a" [models]="models" defaultValue="alpha" placeholder="Choose A" />
      <tr-model-selector data-testid="instance-b" [models]="models" defaultValue="beta" placeholder="Choose B" />
    `,
  })(HostComponent)

  let appRef
  try {
    appRef = await bootstrapApplication(HostComponent, {
      providers: [provideZonelessChangeDetection()],
    })
    await appRef.whenStable()

    const triggerA = dom.window.document.querySelector('[data-testid="instance-a"] button')
    const triggerB = dom.window.document.querySelector('[data-testid="instance-b"] button')
    assert.ok(triggerA)
    assert.ok(triggerB)
    assert.notEqual(triggerA.getAttribute('aria-controls'), triggerB.getAttribute('aria-controls'))

    // Trusted SVG renders path in instance A; forged unbranded icon in instance B does NOT render SVG
    assert.ok(triggerA.querySelector('svg.tr-model-selector__trigger-icon path'))
    assert.equal(triggerB.querySelector('svg.tr-model-selector__trigger-icon'), null)
    assert.equal(globalThis.__ngXss, undefined)

    // Opening instance A does not affect instance B
    triggerA.click()
    await appRef.whenStable()

    assert.equal(triggerA.getAttribute('aria-expanded'), 'true')
    assert.equal(triggerB.getAttribute('aria-expanded'), 'false')

    const listboxIdA = triggerA.getAttribute('aria-controls')
    const listboxA = dom.window.document.getElementById(listboxIdA)
    assert.ok(listboxA)
    const options = listboxA.querySelectorAll('[role="option"]')
    assert.equal(options.length, 3)

    // Clicking beta option updates instance A only and closes portal
    options[2].click()
    await appRef.whenStable()

    assert.equal(triggerA.getAttribute('aria-expanded'), 'false')
    assert.equal(triggerA.getAttribute('aria-label'), 'Beta model')
    assert.equal(dom.window.document.getElementById(listboxIdA), null)
    assert.equal(triggerB.getAttribute('aria-expanded'), 'false')
  } finally {
    appRef?.destroy()
    getPlatform()?.destroy()
    dom.window.close()
  }
})

test('respects controlled rejected updates, contextual ng-template directives, and clean unmount under Zoneless', async () => {
  const dom = setupDom()
  const rejectedEvents = []

  class HostComponent {
    models = MODELS
    mounted = signal(true)
    controlledValue = signal('alpha')
    controlledOpen = signal(false)

    onRejectedOpen(next) {
      rejectedEvents.push(`open:${next}`)
    }
    onRejectedValue(next) {
      rejectedEvents.push(`value:${next}`)
    }
  }
  Component({
    selector: 'app-host',
    imports: [
      TrModelSelectorComponent,
      TrModelSelectorTriggerDirective,
      TrModelSelectorHeaderDirective,
      TrModelSelectorItemDirective,
      TrModelSelectorEmptyDirective,
      TrModelSelectorFooterDirective,
    ],
    template: `
      <tr-model-selector
        data-testid="controlled"
        [models]="models"
        [modelValue]="controlledValue()"
        [open]="controlledOpen()"
        (openChange)="onRejectedOpen($event)"
        (modelValueChange)="onRejectedValue($event)"
      />
      @if (mounted()) {
        <tr-model-selector
          data-testid="templated"
          [models]="models"
          defaultValue="alpha"
          [searchable]="true"
          [closeOnSelect]="false"
          searchPlaceholder="Search models"
        >
          <ng-template trModelSelectorHeader let-option="option" let-query="query">
            <div data-testid="tpl-header">{{ option?.label }}:{{ query }}</div>
          </ng-template>
          <ng-template trModelSelectorItem let-option="option" let-selected="selected">
            <span>{{ option.label }}{{ selected ? ' *' : '' }}</span>
          </ng-template>
          <ng-template trModelSelectorEmpty let-query="query">
            <span data-testid="tpl-empty">None:{{ query }}</span>
          </ng-template>
          <ng-template trModelSelectorFooter let-values="values" let-setFeatureValue="setFeatureValue" let-close="close">
            <button
              type="button"
              data-testid="tpl-footer-toggle"
              (click)="setFeatureValue('search', values['search'] !== true)"
            >
              Search:{{ values['search'] }}
            </button>
            <button type="button" data-testid="tpl-footer-close" (click)="close()">Close</button>
          </ng-template>
        </tr-model-selector>
      }
    `,
  })(HostComponent)

  let appRef
  try {
    appRef = await bootstrapApplication(HostComponent, {
      providers: [provideZonelessChangeDetection()],
    })
    await appRef.whenStable()

    // 1. Controlled rejected update keeps aria-expanded="false" while firing openChange
    const controlledTrigger = dom.window.document.querySelector('[data-testid="controlled"] button')
    controlledTrigger.click()
    await appRef.whenStable()
    assert.equal(controlledTrigger.getAttribute('aria-expanded'), 'false')
    assert.deepEqual(rejectedEvents, ['open:true'])

    // 2. Contextual templates receive snapshot and invoke domain commands
    const templatedTrigger = dom.window.document.querySelector('[data-testid="templated"] button')
    templatedTrigger.click()
    await appRef.whenStable()

    assert.equal(dom.window.document.querySelector('[data-testid="tpl-header"]')?.textContent?.trim(), 'Alpha model:')
    const toggleBtn = dom.window.document.querySelector('[data-testid="tpl-footer-toggle"]')
    assert.equal(toggleBtn?.textContent?.trim(), 'Search:false')
    toggleBtn.click()
    await appRef.whenStable()
    assert.equal(toggleBtn?.textContent?.trim(), 'Search:true')

    // Unmounting while open cleanly removes portal
    const hostInstance = appRef.components[0].instance
    hostInstance.mounted.set(false)
    await appRef.whenStable()
    assert.equal(dom.window.document.querySelector('[data-testid="tpl-header"]'), null)
    assert.equal(dom.window.document.querySelector('[role="listbox"]'), null)
  } finally {
    appRef?.destroy()
    getPlatform()?.destroy()
    dom.window.close()
  }
})

test('wraps TemplateRef icons with icon class & aria-hidden and tracks focusout before programmatic close', async () => {
  const dom = setupDom()

  class HostComponent {
    open = signal(true)
    buildModels(iconTpl) {
      return [{ id: 'tpl', label: 'Template model', icon: iconTpl }]
    }
  }
  Component({
    selector: 'app-host',
    imports: [TrModelSelectorComponent],
    template: `
      <ng-template #customIcon><span data-testid="tpl-icon-inner">T</span></ng-template>
      <tr-model-selector
        data-testid="tpl-selector"
        [models]="buildModels(customIcon)"
        modelValue="tpl"
        [open]="open()"
        [searchable]="true"
      />
    `,
  })(HostComponent)

  let appRef
  try {
    appRef = await bootstrapApplication(HostComponent, {
      providers: [provideZonelessChangeDetection()],
    })
    await appRef.whenStable()

    const trigger = dom.window.document.querySelector('[data-testid="tpl-selector"] button')
    const triggerIconWrapper = trigger?.querySelector('span.tr-model-selector__trigger-icon')
    assert.ok(triggerIconWrapper)
    assert.equal(triggerIconWrapper.getAttribute('aria-hidden'), 'true')
    assert.ok(triggerIconWrapper.querySelector('[data-testid="tpl-icon-inner"]'))

    const searchInput = dom.window.document.querySelector('[data-model-selector-search-input]')
    assert.ok(searchInput)
    // Wait for async floating positioning and initial focus to settle before simulating user blur
    await new Promise((resolve) => setTimeout(resolve, 20))
    assert.equal(dom.window.document.activeElement, searchInput)

    // Blur to non-focusable background triggers focusout with relatedTarget = null
    searchInput.blur()
    assert.notEqual(dom.window.document.activeElement, searchInput)

    appRef.components[0].instance.open.set(false)
    await appRef.whenStable()
    assert.notEqual(dom.window.document.activeElement, trigger)
  } finally {
    appRef?.destroy()
    getPlatform()?.destroy()
    dom.window.close()
  }
})

test('tracks rejected close intent inside the actual portal document', async () => {
  const dom = setupDom('<!doctype html><html><body><app-host></app-host><iframe></iframe></body></html>')
  const frameDoc = dom.window.document.querySelector('iframe').contentDocument
  class HostComponent {
    models = MODELS
    open = signal(true)
    closeRequests = 0
    target = frameDoc.body
  }
  Component({
    selector: 'app-host',
    imports: [TrModelSelectorComponent, TrModelSelectorHeaderDirective],
    template: `
      <tr-model-selector [models]="models" defaultValue="alpha" [open]="open()" [appendTo]="target" (openChange)="closeRequests = closeRequests + 1">
        <ng-template trModelSelectorHeader>
          <button type="button" data-testid="frame-first">First</button>
          <button type="button" data-testid="frame-second">Second</button>
        </ng-template>
      </tr-model-selector>
    `,
  })(HostComponent)

  let appRef
  try {
    appRef = await bootstrapApplication(HostComponent, {
      providers: [provideZonelessChangeDetection()],
    })
    await appRef.whenStable()
    const trigger = dom.window.document.querySelector('tr-model-selector button')
    const first = frameDoc.querySelector('[data-testid="frame-first"]')
    const second = frameDoc.querySelector('[data-testid="frame-second"]')
    assert.ok(first && second)
    first.focus()
    assert.equal(frameDoc.activeElement, first)
    first.dispatchEvent(new frameDoc.defaultView.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await appRef.whenStable()
    assert.equal(trigger.getAttribute('aria-expanded'), 'true')
    assert.equal(appRef.components[0].instance.closeRequests, 1)
    second.focus()
    assert.equal(frameDoc.activeElement, second)
    second.blur()
    appRef.components[0].instance.open.set(false)
    await appRef.whenStable()
    assert.notEqual(dom.window.document.activeElement, trigger)
  } finally {
    appRef?.destroy()
    getPlatform()?.destroy()
    dom.window.close()
  }
})
