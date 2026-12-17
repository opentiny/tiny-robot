import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import '@angular/compiler'
import { Component, provideZonelessChangeDetection, signal } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import {
  TrAnchorComponent,
  TrAnchorItemDirective,
  TrAnchorSearchDirective,
} from '../dist/fesm2022/opentiny-tiny-robot-angular.mjs'

test('Anchor APF uses per-instance state and updates contextual templates in a Zoneless host', async () => {
  const dom = new JSDOM('<!doctype html><app-test></app-test>', { pretendToBeVisual: true })
  const { window } = dom
  globalThis.window = window
  globalThis.document = window.document
  globalThis.Node = window.Node
  globalThis.HTMLElement = window.HTMLElement
  globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window)
  globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window)

  class TestApp {
    items = [
      { id: 'a', label: 'Alpha' },
      { id: 'b', label: 'Beta' },
    ]
    searchOptions = { placeholder: 'Find' }
    query = signal(undefined)
    selection = signal('')
    controlled = signal('')
    accept = true
  }
  Component({
    selector: 'app-test',
    imports: [TrAnchorComponent, TrAnchorItemDirective, TrAnchorSearchDirective],
    template: `
      <tr-anchor data-testid="first" [items]="items" expandTrigger="manual" [expanded]="true"
        [searchOptions]="searchOptions" [searchQuery]="query()" (selected)="selection.set($event.id)">
        <ng-template trAnchorItem let-item="item"><strong>{{ item.label }}</strong></ng-template>
        <ng-template trAnchorSearch let-query="searchQuery" let-setQuery="setSearchQuery">
          <input #search [value]="query" (input)="setQuery(search.value)" aria-label="Custom search" />
        </ng-template>
      </tr-anchor>
      <tr-anchor data-testid="second" [searchQuery]="controlled()" (searchQueryChange)="accept && controlled.set($event)" [items]="items" expandTrigger="manual" [expanded]="true" [searchOptions]="searchOptions" />
    `,
  })(TestApp)

  let app
  try {
    app = await bootstrapApplication(TestApp, { providers: [provideZonelessChangeDetection()] })
    await app.whenStable()
    const host = app.components[0].instance
    const first = document.querySelector('[data-testid="first"]')
    const second = document.querySelector('[data-testid="second"]')
    const firstSearch = first.querySelector('[aria-label="Custom search"]')
    assert.equal(first.querySelectorAll('strong').length, 2)
    firstSearch.value = 'Beta'
    firstSearch.dispatchEvent(new window.Event('input', { bubbles: true }))
    await app.whenStable()
    assert.equal(first.querySelector('strong').textContent, 'Beta')
    assert.equal(first.querySelectorAll('button').length, 1)
    assert.equal(second.querySelectorAll('button').length, 2)

    const input = second.querySelector('input')
    host.controlled.set('ab')
    await app.whenStable()
    input.value = 'axb'
    input.setSelectionRange(2, 2)
    input.dispatchEvent(new window.InputEvent('input', { bubbles: true }))
    assert.equal(input.value, 'axb')
    await app.whenStable()
    assert.equal(host.controlled(), 'axb')
    assert.equal(input.selectionStart, 2)

    host.accept = false
    input.value = 'rejected'
    input.dispatchEvent(new window.InputEvent('input', { bubbles: true }))
    await app.whenStable()
    assert.equal(input.value, 'axb')
    input.value = 'draft'
    input.dispatchEvent(new window.InputEvent('input', { bubbles: true, isComposing: true }))
    await app.whenStable()
    assert.equal(input.value, 'draft')
    input.dispatchEvent(new window.CompositionEvent('compositionend', { bubbles: true }))
    await app.whenStable()
    assert.equal(input.value, 'axb')

    host.query.set('Alpha')
    await app.whenStable()
    firstSearch.value = 'Beta'
    firstSearch.dispatchEvent(new window.Event('input', { bubbles: true }))
    await app.whenStable()
    const button = first.querySelector('button')
    assert.equal(button.getAttribute('aria-label'), 'Alpha')
    button.click()
    await app.whenStable()
    assert.equal(host.selection(), 'a')
    app.destroy()
    app = undefined
    button.click()
    assert.equal(first.isConnected, false)
  } finally {
    app?.destroy()
    window.close()
  }
})
