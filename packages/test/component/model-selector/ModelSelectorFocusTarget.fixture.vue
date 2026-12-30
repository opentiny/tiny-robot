<script setup lang="ts">
import { TrModelSelector } from '@opentiny/tiny-robot'
import { observeFocusInside } from '@opentiny/tiny-robot-core/dom'
import { onMounted, onUnmounted, shallowRef } from 'vue'

const open = shallowRef(false)
const closeRequests = shallowRef(0)
const shadowHost = shallowRef<HTMLElement | null>(null)
const frame = shallowRef<HTMLIFrameElement | null>(null)
const target = shallowRef<HTMLElement | undefined>(undefined)
const focusInsideLog = shallowRef<boolean[]>([])
let shadowTarget: HTMLElement
let stopObservingPanel: (() => void) | undefined

function startObservingFramePanel() {
  stopObservingPanel?.()
  stopObservingPanel = undefined
  focusInsideLog.value = []
  const panel = frame.value?.contentDocument?.querySelector<HTMLElement>('[data-retained-panel="true"]')
  if (!panel) return
  stopObservingPanel = observeFocusInside(panel, panel.ownerDocument, (inside) => {
    focusInsideLog.value = [...focusInsideLog.value, inside]
  })
}

onMounted(() => {
  const root = shadowHost.value!.attachShadow({ mode: 'open' })
  shadowTarget = document.createElement('div')
  root.appendChild(shadowTarget)

  const frameDoc = frame.value?.contentDocument
  if (frameDoc) {
    const outsideButton = frameDoc.createElement('button')
    outsideButton.type = 'button'
    outsideButton.dataset.testid = 'frame-outside-button'
    outsideButton.textContent = 'Frame outside target'
    frameDoc.body.appendChild(outsideButton)
  }
})

onUnmounted(() => {
  stopObservingPanel?.()
  stopObservingPanel = undefined
})
</script>

<template>
  <button data-testid="toggle-open" @click="open = !open">Toggle open</button>
  <button data-testid="target-shadow" @click="target = shadowTarget">Move to shadow root</button>
  <button data-testid="target-frame" @click="target = frame?.contentDocument?.body">Move to frame</button>
  <button data-testid="observe-frame-panel" @click="startObservingFramePanel">Observe frame panel</button>
  <output data-testid="close-requests">{{ closeRequests }}</output>
  <output data-testid="focus-inside-log">{{ focusInsideLog.join(',') }}</output>
  <div ref="shadowHost" data-testid="shadow-host"></div>
  <iframe ref="frame" title="Overlay target" data-testid="target-frame-host"></iframe>
  <TrModelSelector
    data-testid="target-selector"
    :models="[{ id: 'alpha', label: 'Alpha model' }]"
    default-value="alpha"
    :open="open"
    :append-to="target"
    @update:open="closeRequests += 1"
  >
    <template #header>
      <div data-testid="focus-panel-header">
        <button type="button">First focus target</button>
        <button type="button">Second focus target</button>
      </div>
    </template>
  </TrModelSelector>
</template>
