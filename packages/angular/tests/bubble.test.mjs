import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import '@angular/compiler'
import { Component, provideZonelessChangeDetection, signal, ViewChild } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import {
  TrBubbleComponent,
  TrBubbleListComponent,
  TrBubbleProviderComponent,
  TrBubbleBoxDirective,
  TrBubbleContentDirective,
  TrBubbleErrorDirective,
  TrBubbleContentFooterDirective,
  TrBubbleBodyDirective,
  BubbleRenderers,
} from '../dist/fesm2022/opentiny-tiny-robot-angular.mjs'

test('Zoneless APF keeps scoped content, recursive events and drafts local to each transcript', async () => {
  const { window } = new JSDOM('<app-test></app-test>', { pretendToBeVisual: true })
  for (const key of ['window', 'document', 'Node', 'HTMLElement', 'DOMParser']) globalThis[key] = window[key]
  globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window)
  globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window)

  class Host {
    store = { name: 'outer' }
    renderers = BubbleRenderers
    matches = (_, item) => item.type === 'custom'
    nested = (_, item) => item.type === 'nested'
    inner = { content: [{ type: 'text', text: 'first' }, { type: 'custom' }] }
    messages = signal([
      { id: 'a', content: [{ type: 'custom' }] },
      { id: 'b', renderKey: 'stable', content: [{ type: 'text', text: 'body' }, { type: 'nested' }] },
    ])
    changes = []
    active = signal(true)
    ngAfterViewInit() {
      const viewport = document.querySelector('#initial')
      Object.defineProperty(viewport, 'scrollHeight', { value: 640 })
      viewport.scrollTo = ({ top, behavior }) => {
        viewport.scrollTop = top
        this.behavior = behavior
      }
      this.initialScroll = this.list.scrollToBottom('instant').then(() => viewport.scrollTop)
    }
    loading = { loading: true, content: [{ type: 'custom' }, { type: 'text' }, { type: 'text' }] }
  }
  ViewChild('list')(Host.prototype, 'list')
  Component({
    selector: 'app-test',
    imports: [
      TrBubbleComponent,
      TrBubbleListComponent,
      TrBubbleProviderComponent,
      TrBubbleBoxDirective,
      TrBubbleContentDirective,
      TrBubbleErrorDirective,
      TrBubbleContentFooterDirective,
      TrBubbleBodyDirective,
    ],
    template: `
      <ng-template trBubbleContent #child let-store="store">
        <span class="saved">{{ store.name }}</span>
      </ng-template>
      <ng-template trBubbleContent #parent let-store="store">
        <button (click)="store.name = 'saved'">Save</button>
        <tr-bubble [message]="{content:'nested'}" [fallbackContentRenderer]="child" />
        <tr-bubble-provider [store]="{name:'ignored'}">
          <tr-bubble [message]="{content:'nested'}" [fallbackContentRenderer]="child" />
        </tr-bubble-provider>
      </ng-template>
      <tr-bubble-list #list id="initial" [messages]="[{content:'root'}]"
        [roleConfigs]="{assistant:{fallbackContentRenderer:parent}}" />
      <tr-bubble [message]="{content:'independent'}" [fallbackContentRenderer]="child" />
      <tr-bubble-provider [store]="store" [errorRenderer]="renderers.Error">
        <ng-template trBubbleContent #field let-store="store" let-emit="emit" let-attrs="attributes">
          <input [attr.aria-label]="store.name + attrs.label" (change)="emit({name:'state:update',payload:{key:'saved',value:true}})" />
        </ng-template>
        <ng-template trBubbleContent #recursive let-render="renderContent">
          <ng-container [trBubbleBody]="render(inner)" />
        </ng-template>
        <ng-template trBubbleBox #box let-body="body">
          <tr-bubble-provider [store]="{name:'inner'}" [contentAttributes]="{label:'base'}"
            [contentRendererMatches]="[{find:matches,renderer:field,attributes:{label:'field'}},{find:nested,renderer:recursive}]">
            <ng-container [trBubbleBody]="body" />
          </tr-bubble-provider>
        </ng-template>
        <tr-bubble-list [messages]="messages()" [roleConfigs]="{assistant:{fallbackBoxRenderer:box}}" (stateChange)="changes.push($event)" />
        <tr-bubble-provider>
          <tr-bubble [message]="{content:'sibling',state:{error:'private'}}" />
        </tr-bubble-provider>
        <ng-template trBubbleBox #scoped let-body="body">
          <tr-bubble-provider [contentRendererMatches]="active() ? [{find:matches,renderer:field,priority:-5,attributes:{label:'first'}}] : []">
            <ng-container [trBubbleBody]="body" />
          </tr-bubble-provider>
        </ng-template>
        <ng-template trBubbleBox #forward let-body="body"><ng-container [trBubbleBody]="body" /></ng-template>
        <tr-bubble-provider [fallbackBoxRenderer]="forward" [fallbackContentRenderer]="field" [contentAttributes]="{label:'forwarded'}">
          <tr-bubble [message]="{content:'projected'}" />
        </tr-bubble-provider>
        <tr-bubble id="pending" [message]="loading" [fallbackBoxRenderer]="scoped">
          <ng-template trBubbleContentFooter>
            <footer><tr-bubble [message]="{content:[{type:'custom'}]}" /></footer>
          </ng-template>
        </tr-bubble>
        <tr-bubble [message]="{loading:true,state:{error:0}}" />
        <ng-template trBubbleError #innerError let-message="message">
          <small>inner {{message.state.error}}</small>
          <tr-bubble [message]="{content:'nested error'}" />
        </ng-template>
        <ng-template trBubbleBox #errorBox let-body="body">
          <tr-bubble-provider [errorRenderer]="active() ? innerError : null" [fallbackContentRenderer]="field" [contentAttributes]="{label:'error'}">
            <ng-container [trBubbleBody]="body" />
          </tr-bubble-provider>
        </ng-template>
        <tr-bubble id="inlineError" [message]="{content:'inline', state:{error:'failed'}}" [fallbackBoxRenderer]="errorBox" />
        <tr-bubble id="splitError" [message]="{content:[{type:'text'}, {type:'text'}], state:{error:'outer'}}" contentRenderMode="split" [fallbackBoxRenderer]="errorBox" />
      </tr-bubble-provider>
    `,
  })(Host)
  let app
  try {
    app = await bootstrapApplication(Host, { providers: [provideZonelessChangeDetection()] })
    await app.whenStable()
    const host = app.components[0].instance
    assert.equal(await host.initialScroll, 640)
    assert.equal(host.behavior, 'instant')
    document.querySelector('#initial button').click()
    await app.whenStable()
    assert.deepEqual(
      [...document.querySelectorAll('.saved')].map((el) => el.textContent),
      ['saved', 'saved', ''],
    )
    const fields = () => document.querySelectorAll('[aria-label="outerfield"]')
    assert.equal(fields().length, 2)
    assert.ok(
      document.querySelector('[aria-label="outerforwarded"]'),
      'Box declared outside must use the active content provider',
    )
    assert.equal(document.querySelector('[data-type="loading"] svg').childElementCount > 0, true)
    const inlineError = document.querySelector('#inlineError')
    assert.equal(inlineError.querySelector('small')?.textContent, 'inner failed')
    assert.ok(inlineError.querySelector('small + tr-bubble [aria-label="outererror"]'))
    assert.deepEqual(
      [...document.querySelectorAll('[role=alert]')].map((el) => el.textContent.trim()),
      ['0', 'outer'],
    )
    const pending = document.querySelector('#pending')
    assert.equal(pending.querySelectorAll('[data-type="loading"]').length, 1)
    assert.ok(pending.querySelector('footer [aria-label="outerfirst"]'))
    assert.equal(pending.querySelectorAll('[aria-label="outerfirst"]').length, 2)
    host.active.set(false)
    await app.whenStable()
    assert.equal(pending.querySelectorAll('[data-type="loading"]').length, 1)
    assert.equal(pending.querySelector('input'), null)
    assert.equal(inlineError.querySelector('small, [role=alert]'), null)
    const field = fields()[1]
    field.value = 'draft'
    host.messages.update(([a, b]) => [{ ...b, id: 'server' }, a])
    await app.whenStable()
    assert.equal(fields()[0].value, 'draft')
    fields()[0].dispatchEvent(new window.Event('change'))
    await app.whenStable()
    assert.deepEqual(host.changes, [{ key: 'saved', value: true, messageIndex: 0, contentIndex: 1 }])
    assert.equal(
      document.querySelector('tr-bubble-provider tr-bubble-provider tr-bubble').textContent.trim(),
      'sibling',
    )
  } finally {
    app?.destroy()
    window.close()
  }
})
