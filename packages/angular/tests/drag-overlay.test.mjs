import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import '@angular/compiler'
import { Component, provideZonelessChangeDetection, signal } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import {
  TrDragOverlayComponent,
  TrDragOverlayContentDirective,
  TrDropzoneDirective,
} from '../dist/fesm2022/opentiny-tiny-robot-angular.mjs'

test('Zoneless DragOverlay switches targets and Dropzone settles disable and destroy per instance', async () => {
  const { window } = new JSDOM('<!doctype html><app-drop></app-drop>')
  for (const name of ['document', 'HTMLElement', 'Node', 'DOMParser', 'MutationObserver'])
    globalThis[name] = window[name]
  globalThis.window = window
  globalThis.requestAnimationFrame = (callback) => setTimeout(callback, 0)
  globalThis.cancelAnimationFrame = clearTimeout

  class Host {
    disabled = signal(false)
    alternate = signal(false)
    mounted = signal(true)
    calls = []
    dropResults = []
    fileRules = new (class {
      get accept() {
        return '.txt'
      }

      get disabled() {
        return false
      }
    })()
    disabledRules = new (class {
      get disabled() {
        return true
      }
    })()
  }
  Component({
    selector: 'app-drop',
    imports: [TrDragOverlayComponent, TrDragOverlayContentDirective, TrDropzoneDirective],
    template: `
      @if (mounted()) {
        <div id="first" [trDropzone]="{ disabled: disabled() }" (dropzoneDraggingChange)="calls.push(['first', $event])"></div>
      }
      <div id="inherited-rules" [trDropzone]="fileRules" (dropzoneDrop)="dropResults.push(['drop', $event])" (dropzoneError)="dropResults.push(['error', $event])"></div>
      <div id="inherited-disabled" [trDropzone]="disabledRules"></div>
      <div #second id="second" trDropzone (dropzoneDraggingChange)="calls.push(['second', $event])"></div>
      <div #next id="next"></div>
      <tr-drag-overlay [isDragging]="true" [dragTarget]="alternate() ? next : second">
        <ng-template trDragOverlayContent let-isDragging="isDragging">{{ isDragging }}</ng-template>
      </tr-drag-overlay>
    `,
  })(Host)

  const app = await bootstrapApplication(Host, { providers: [provideZonelessChangeDetection()] })
  try {
    await app.whenStable()
    const host = app.components[0].instance
    const first = document.querySelector('#first')
    const inheritedRules = document.querySelector('#inherited-rules')
    const inheritedDisabled = document.querySelector('#inherited-disabled')
    const second = document.querySelector('#second')
    const next = document.querySelector('#next')
    const overlay = document.querySelector('tr-drag-overlay')
    second.getBoundingClientRect = () => new window.DOMRect(10, 20, 100, 200)
    next.getBoundingClientRect = () => new window.DOMRect(30, 40, 300, 400)
    document.dispatchEvent(new window.Event('scroll'))
    await app.whenStable()
    assert.equal(overlay.style.left, '10px')
    assert.equal(overlay.textContent.trim(), 'true')
    host.alternate.set(true)
    await app.whenStable()
    assert.equal(overlay.style.left, '30px')
    assert.equal(overlay.style.width, '300px')

    const enter = (target) => target.dispatchEvent(new window.Event('dragenter'))
    enter(first)
    enter(second)
    host.disabled.set(true)
    await app.whenStable()
    enter(first)
    host.disabled.set(false)
    await app.whenStable()
    enter(first)
    host.mounted.set(false)
    await app.whenStable()
    enter(first)
    const start = (element) => ({ dragging: true, element })
    const end = { dragging: false, element: null }
    assert.deepEqual(host.calls, [
      ['first', start(first)],
      ['second', start(second)],
      ['first', end],
      ['first', start(first)],
      ['first', end],
    ])

    const dropEvent = new window.Event('drop', { cancelable: true })
    Object.defineProperty(dropEvent, 'dataTransfer', {
      value: { files: [new window.File(['image'], 'image.png', { type: 'image/png' })] },
    })
    inheritedRules.dispatchEvent(dropEvent)
    assert.equal(dropEvent.defaultPrevented, true)
    assert.deepEqual(
      host.dropResults.map(([type, value]) => [type, type === 'error' ? value.code : value]),
      [['error', 'file-type-not-allowed']],
    )
    const ignoredDrop = new window.Event('drop', { cancelable: true })
    Object.defineProperty(ignoredDrop, 'dataTransfer', {
      value: { files: [new window.File(['text'], 'note.txt', { type: 'text/plain' })] },
    })
    inheritedDisabled.dispatchEvent(ignoredDrop)
    assert.equal(ignoredDrop.defaultPrevented, false)
    assert.equal(host.dropResults.length, 1)
  } finally {
    app.destroy()
    window.close()
  }
})
