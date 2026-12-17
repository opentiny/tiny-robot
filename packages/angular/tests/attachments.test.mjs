import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import '@angular/compiler'
import { Component, provideZonelessChangeDetection, signal } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import { TrAttachmentsComponent } from '../dist/fesm2022/opentiny-tiny-robot-angular.mjs'

test('Attachments isolates native state, synchronizes inputs and cancels events under Zoneless', async () => {
  const dom = new JSDOM('<!doctype html><html><body><app-attachments></app-attachments></body></html>', {
    url: 'http://localhost/',
  })
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    Element: dom.window.Element,
    Node: dom.window.Node,
    DOMParser: dom.window.DOMParser,
    getComputedStyle: dom.window.getComputedStyle,
  })
  class Host {
    items = signal([{ id: 'report', url: '/report.pdf', status: 'error', message: 'interrupted' }])
    calls = []
    prevent(event) {
      event.event.preventDefault()
      this.calls.push(event.file.id)
    }
  }
  Component({
    selector: 'app-attachments',
    imports: [TrAttachmentsComponent],
    template: `
      <tr-attachments data-testid="first" [items]="items()" variant="card"
        (remove)="calls.push('remove')" (itemsChange)="calls.push('change')"
        (retry)="calls.push($event.message)" (download)="prevent($event)" (preview)="prevent($event)" />
      <tr-attachments data-testid="second" [items]="items()" variant="card" />
    `,
  })(Host)
  let app
  try {
    app = await bootstrapApplication(Host, { providers: [provideZonelessChangeDetection()] })
    await app.whenStable()
    const host = app.components[0].instance
    const first = document.querySelector('[data-testid="first"]')
    const second = document.querySelector('[data-testid="second"]')
    first.querySelector('button[aria-label="移除文件"]').click()
    await app.whenStable()
    assert.equal(first.textContent.trim(), '')
    assert.ok(second.textContent.includes('report.pdf'))
    assert.deepEqual(host.calls, ['remove', 'change'])
    host.items.set([{ id: 'report', url: '/report.pdf', status: 'error', message: 'interrupted' }])
    await app.whenStable()
    Array.from(first.querySelectorAll('button'))
      .find((button) => button.textContent.trim() === '重试')
      .click()
    assert.equal(host.calls.at(-1), 'interrupted')
    assert.ok(first.textContent.includes('上传失败'))
    host.items.set([{ id: 'photo', url: '/photo.png' }])
    await app.whenStable()
    const download = new dom.window.MouseEvent('click', { bubbles: true, cancelable: true })
    first.querySelector('a').dispatchEvent(download)
    assert.equal(download.defaultPrevented, true)
    Array.from(first.querySelectorAll('button'))
      .find((button) => button.textContent.trim() === '预览')
      .click()
    await app.whenStable()
    assert.equal(first.querySelector('[role="dialog"]'), null)
    Array.from(second.querySelectorAll('button'))
      .find((button) => button.textContent.trim() === '预览')
      .click()
    await app.whenStable()
    assert.ok(second.querySelector('[role="dialog"]'))
    host.items.set([])
    await app.whenStable()
    assert.equal(first.textContent.trim(), '')
  } finally {
    app?.destroy()
    assert.equal(document.querySelector('[role="dialog"]'), null)
    dom.window.close()
  }
})
