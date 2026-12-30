import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import '@angular/compiler'
import { Component, getPlatform, provideZonelessChangeDetection, signal } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import {
  TrLayoutAsideToggleComponent,
  TrLayoutAsideToggleTemplateDirective,
  TrLayoutComponent,
  TrLayoutProxyScrollbarComponent,
} from '../dist/fesm2022/opentiny-tiny-robot-angular.mjs'

function setupDom() {
  const dom = new JSDOM('<!doctype html><html><body><app-host></app-host></body></html>', {
    pretendToBeVisual: true,
    url: 'http://localhost/',
  })
  globalThis.window = dom.window
  globalThis.document = dom.window.document
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.Element = dom.window.Element
  globalThis.Node = dom.window.Node
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  }
  globalThis.MutationObserver = class {
    observe() {}
    disconnect() {}
  }
  globalThis.requestAnimationFrame = (callback) => setTimeout(callback, 0)
  globalThis.cancelAnimationFrame = (id) => clearTimeout(id)
  return dom
}

test('Layout keeps controlled sidebar rejection and contextual toggles under Zoneless Angular', async () => {
  const dom = setupDom()
  class Host {
    leftOpen = signal(false)
    requests = []
    onRequest(detail) {
      this.requests.push(detail)
    }
  }
  Component({
    selector: 'app-host',
    imports: [TrLayoutComponent, TrLayoutAsideToggleComponent],
    template: `
      <tr-layout mode="normal" [leftAside]="{open:leftOpen()}" [rightAside]="{defaultOpen:true}"
        (aside-open-change)="onRequest($event)">
        <div trLayoutHeader><tr-layout-aside-toggle side="left" /></div>
        <div trLayoutLeftAside data-testid="left">Left</div>
        <div trLayoutMain>Main</div>
        <div trLayoutRightAside data-testid="right">Right</div>
      </tr-layout>
    `,
  })(Host)
  let app
  try {
    getPlatform()?.destroy()
    app = await bootstrapApplication(Host, { providers: [provideZonelessChangeDetection()] })
    await app.whenStable()
    const trigger = dom.window.document.querySelector('button')
    assert.equal(trigger.textContent?.trim(), 'Expand navigation')
    trigger.click()
    await app.whenStable()
    assert.deepEqual(app.components[0].instance.requests, [{ side: 'left', open: true }])
    assert.equal(trigger.textContent?.trim(), 'Expand navigation')
    app.components[0].instance.leftOpen.set(true)
    await app.whenStable()
    assert.equal(
      dom.window.document.querySelector('[data-testid="left"]').closest('aside')?.getAttribute('aria-hidden'),
      null,
    )
  } finally {
    app?.destroy()
    dom.window.close()
  }
})

test('Layout proxy scrollbar removes the target marker on unmount', async () => {
  const dom = setupDom()
  class Host {
    mounted = signal(true)
    target = null
  }
  Component({
    selector: 'app-host',
    imports: [TrLayoutProxyScrollbarComponent],
    template: `<div #scroll data-testid="scroll" style="height:100px;overflow:auto"><div style="height:500px"></div></div>@if (mounted()) { <tr-layout-proxy-scrollbar [scrollTarget]="scroll" /> }`,
  })(Host)
  let app
  try {
    getPlatform()?.destroy()
    app = await bootstrapApplication(Host, { providers: [provideZonelessChangeDetection()] })
    await app.whenStable()
    const scroll = dom.window.document.querySelector('[data-testid="scroll"]')
    assert.equal(scroll.classList.contains('tr-layout-proxy-scrollbar-target'), true)
    app.components[0].instance.mounted.set(false)
    await app.whenStable()
    assert.equal(scroll.classList.contains('tr-layout-proxy-scrollbar-target'), false)
  } finally {
    app?.destroy()
    dom.window.close()
  }
})

test('Layout proxy scrollbar keeps markers isolated between instances', async () => {
  const dom = setupDom()
  class Host {
    mounted = signal(true)
  }
  Component({
    selector: 'app-host',
    imports: [TrLayoutProxyScrollbarComponent],
    template: `
      <div #a data-testid="a"></div>
      <div #b data-testid="b"></div>
      @if (mounted()) { <tr-layout-proxy-scrollbar [scrollTarget]="a" /> }
      <tr-layout-proxy-scrollbar [scrollTarget]="b" />
    `,
  })(Host)
  let app
  try {
    getPlatform()?.destroy()
    app = await bootstrapApplication(Host, { providers: [provideZonelessChangeDetection()] })
    await app.whenStable()
    const a = dom.window.document.querySelector('[data-testid="a"]')
    const b = dom.window.document.querySelector('[data-testid="b"]')
    assert.equal(a.classList.contains('tr-layout-proxy-scrollbar-target'), true)
    assert.equal(b.classList.contains('tr-layout-proxy-scrollbar-target'), true)
    app.components[0].instance.mounted.set(false)
    await app.whenStable()
    assert.equal(b.classList.contains('tr-layout-proxy-scrollbar-target'), true)
  } finally {
    app?.destroy()
    dom.window.close()
  }
})

test('Layout proxy scrollbar keeps a shared marker until the last instance unmounts', async () => {
  const dom = setupDom()
  class Host {
    count = signal(2)
  }
  Component({
    selector: 'app-host',
    imports: [TrLayoutProxyScrollbarComponent],
    template: `
      <div #scroll data-testid="shared"></div>
      @if (count() > 0) { <tr-layout-proxy-scrollbar [scrollTarget]="scroll" /> }
      @if (count() > 1) { <tr-layout-proxy-scrollbar [scrollTarget]="scroll" /> }
    `,
  })(Host)
  let app
  try {
    getPlatform()?.destroy()
    app = await bootstrapApplication(Host, { providers: [provideZonelessChangeDetection()] })
    await app.whenStable()
    const target = dom.window.document.querySelector('[data-testid="shared"]')
    assert.equal(target.classList.contains('tr-layout-proxy-scrollbar-target'), true)
    app.components[0].instance.count.set(1)
    await app.whenStable()
    assert.equal(target.classList.contains('tr-layout-proxy-scrollbar-target'), true)
    app.components[0].instance.count.set(0)
    await app.whenStable()
    assert.equal(target.classList.contains('tr-layout-proxy-scrollbar-target'), false)
  } finally {
    app?.destroy()
    dom.window.close()
  }
})

test('Layout renders only projected regions and preserves uncontrolled defaults across inline config updates', async () => {
  const dom = setupDom()
  class Host {
    tick = signal(0)
    refresh() {
      this.tick.update((value) => value + 1)
    }
  }
  Component({
    selector: 'app-host',
    imports: [TrLayoutComponent, TrLayoutAsideToggleComponent],
    template: `
      <button type="button" (click)="refresh()">Refresh host</button>
      <tr-layout mode="normal" [rightAside]="{defaultOpen:false}">
        <div trLayoutHeader><tr-layout-aside-toggle side="right" /></div>
        <div trLayoutMain>Main</div>
        <div trLayoutRightAside>Right</div>
      </tr-layout>
    `,
  })(Host)
  let app
  try {
    getPlatform()?.destroy()
    app = await bootstrapApplication(Host, { providers: [provideZonelessChangeDetection()] })
    await app.whenStable()
    assert.equal(dom.window.document.querySelectorAll('.tr-layout__header').length, 1)
    assert.equal(dom.window.document.querySelectorAll('.tr-layout__footer').length, 0)
    assert.equal(dom.window.document.querySelectorAll('.tr-layout__aside--left').length, 0)
    const toggle = dom.window.document.querySelector('tr-layout-aside-toggle button')
    assert.equal(toggle.textContent?.trim(), 'Show side panel')
    toggle.click()
    await app.whenStable()
    assert.equal(toggle.textContent?.trim(), 'Hide side panel')
    dom.window.document.querySelector('button')?.click()
    await app.whenStable()
    assert.equal(toggle.textContent?.trim(), 'Hide side panel')
  } finally {
    app?.destroy()
    dom.window.close()
  }
})

test('Layout AsideToggle template receives the effective open state', async () => {
  const dom = setupDom()
  class Host {}
  Component({
    selector: 'app-host',
    imports: [TrLayoutComponent, TrLayoutAsideToggleComponent, TrLayoutAsideToggleTemplateDirective],
    template: `
      <tr-layout mode="normal" [leftAside]="{defaultOpen:false}">
        <div trLayoutHeader>
          <tr-layout-aside-toggle side="left">
            <ng-template trLayoutAsideToggle let-isOpen="isOpen">{{ isOpen ? 'open' : 'closed' }}</ng-template>
          </tr-layout-aside-toggle>
        </div>
        <div trLayoutLeftAside>Left</div>
        <div trLayoutMain>Main</div>
      </tr-layout>
    `,
  })(Host)
  let app
  try {
    getPlatform()?.destroy()
    app = await bootstrapApplication(Host, { providers: [provideZonelessChangeDetection()] })
    await app.whenStable()
    const button = dom.window.document.querySelector('tr-layout-aside-toggle button')
    assert.equal(button.textContent?.trim(), 'closed')
    button.click()
    await app.whenStable()
    assert.equal(button.textContent?.trim(), 'open')
  } finally {
    app?.destroy()
    dom.window.close()
  }
})
