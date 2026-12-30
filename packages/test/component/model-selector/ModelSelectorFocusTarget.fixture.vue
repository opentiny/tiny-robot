<script setup lang="ts">
import { TrModelSelector } from '@opentiny/tiny-robot'
import { observeFocusInside } from '@opentiny/tiny-robot-core/dom'
import { onMounted, onUnmounted, shallowRef } from 'vue'

const open = shallowRef(false)
const acceptClose = shallowRef(false)
const closeRequests = shallowRef(0)
const shadowHost = shallowRef<HTMLElement | null>(null)
const frame = shallowRef<HTMLIFrameElement | null>(null)
const target = shallowRef<HTMLElement | undefined>(undefined)
const focusInsideLog = shallowRef<boolean[]>([])
const lightProbePanel = shallowRef<HTMLElement | null>(null)
const shadowProbeHost = shallowRef<HTMLElement | null>(null)
const nestedShadowProbeHost = shallowRef<HTMLElement | null>(null)
const lightExternalFocusCount = shallowRef(0)
const lightTransitions = shallowRef<boolean[]>([])
const shadowExternalFocusCount = shallowRef(0)
const shadowTransitions = shallowRef<boolean[]>([])
const nestedShadowExternalFocusCount = shallowRef(0)
const nestedShadowTransitions = shallowRef<boolean[]>([])
let shadowTarget: HTMLElement
let stopObservingPanel: (() => void) | undefined
let stopLightProbe: (() => void) | undefined
let stopShadowProbe: (() => void) | undefined
let stopNestedShadowProbe: (() => void) | undefined

function handleOpenUpdate(nextOpen: boolean) {
  closeRequests.value += 1
  if (acceptClose.value) {
    open.value = nextOpen
  }
}

function resetShadowProbes() {
  shadowExternalFocusCount.value = 0
  shadowTransitions.value = []
  nestedShadowExternalFocusCount.value = 0
  nestedShadowTransitions.value = []
}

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

  if (lightProbePanel.value) {
    stopLightProbe = observeFocusInside(
      lightProbePanel.value,
      document,
      (inside) => {
        lightTransitions.value = [...lightTransitions.value, inside]
      },
      {
        onExternalFocus: () => {
          lightExternalFocusCount.value += 1
        },
      },
    )
  }

  if (shadowProbeHost.value) {
    const probeRoot = shadowProbeHost.value.attachShadow({ mode: 'open' })
    const probePanel = document.createElement('div')
    const insideBtn = document.createElement('button')
    insideBtn.type = 'button'
    insideBtn.dataset.testid = 'shadow-probe-inside'
    insideBtn.textContent = 'Shadow probe inside'
    probePanel.appendChild(insideBtn)
    const siblingBtn = document.createElement('button')
    siblingBtn.type = 'button'
    siblingBtn.dataset.testid = 'shadow-probe-outside'
    siblingBtn.textContent = 'Shadow probe outside'
    probeRoot.append(probePanel, siblingBtn)
    stopShadowProbe = observeFocusInside(
      probePanel,
      document,
      (inside) => {
        shadowTransitions.value = [...shadowTransitions.value, inside]
      },
      {
        onExternalFocus: () => {
          shadowExternalFocusCount.value += 1
        },
      },
    )
  }

  if (nestedShadowProbeHost.value) {
    const outerRoot = nestedShadowProbeHost.value.attachShadow({ mode: 'open' })
    const innerHost = document.createElement('div')
    innerHost.dataset.testid = 'nested-shadow-inner-host'
    outerRoot.appendChild(innerHost)
    const innerRoot = innerHost.attachShadow({ mode: 'open' })
    const nestedPanel = document.createElement('div')
    const nestedInsideBtn = document.createElement('button')
    nestedInsideBtn.type = 'button'
    nestedInsideBtn.dataset.testid = 'nested-shadow-probe-inside'
    nestedInsideBtn.textContent = 'Nested shadow probe inside'
    nestedPanel.appendChild(nestedInsideBtn)
    innerRoot.appendChild(nestedPanel)
    stopNestedShadowProbe = observeFocusInside(
      nestedPanel,
      document,
      (inside) => {
        nestedShadowTransitions.value = [...nestedShadowTransitions.value, inside]
      },
      {
        onExternalFocus: () => {
          nestedShadowExternalFocusCount.value += 1
        },
      },
    )
  }
})

onUnmounted(() => {
  stopObservingPanel?.()
  stopObservingPanel = undefined
  stopLightProbe?.()
  stopLightProbe = undefined
  stopShadowProbe?.()
  stopShadowProbe = undefined
  stopNestedShadowProbe?.()
  stopNestedShadowProbe = undefined
})
</script>

<template>
  <button data-testid="toggle-open" @click="open = !open">Toggle open</button>
  <button data-testid="toggle-accept-close" @click="acceptClose = !acceptClose">Accept close: {{ acceptClose }}</button>
  <button data-testid="target-shadow" @click="target = shadowTarget">Move to shadow root</button>
  <button data-testid="target-frame" @click="target = frame?.contentDocument?.body">Move to frame</button>
  <button data-testid="observe-frame-panel" @click="startObservingFramePanel">Observe frame panel</button>
  <button data-testid="reset-shadow-probe" @click="resetShadowProbes">Reset shadow probe</button>
  <button type="button" data-testid="parent-outside-button">Parent outside button</button>
  <output data-testid="close-requests">{{ closeRequests }}</output>
  <output data-testid="focus-inside-log">{{ focusInsideLog.join(',') }}</output>
  <output data-testid="light-external-count">{{ lightExternalFocusCount }}</output>
  <output data-testid="light-transitions">{{ lightTransitions.join(',') }}</output>
  <output data-testid="shadow-external-count">{{ shadowExternalFocusCount }}</output>
  <output data-testid="shadow-transitions">{{ shadowTransitions.join(',') }}</output>
  <output data-testid="nested-shadow-external-count">{{ nestedShadowExternalFocusCount }}</output>
  <output data-testid="nested-shadow-transitions">{{ nestedShadowTransitions.join(',') }}</output>
  <div ref="lightProbePanel" data-testid="light-probe-panel">
    <button type="button" data-testid="light-probe-inside">Light probe inside</button>
  </div>
  <button type="button" data-testid="light-probe-outside">Light probe outside</button>
  <div ref="shadowProbeHost" data-testid="shadow-probe-host"></div>
  <div ref="nestedShadowProbeHost" data-testid="nested-shadow-probe-host"></div>
  <div ref="shadowHost" data-testid="shadow-host"></div>
  <iframe ref="frame" title="Overlay target" data-testid="target-frame-host"></iframe>
  <TrModelSelector
    data-testid="target-selector"
    :models="[{ id: 'alpha', label: 'Alpha model' }]"
    default-value="alpha"
    :open="open"
    :append-to="target"
    @update:open="handleOpenUpdate"
  >
    <template #header>
      <div data-testid="focus-panel-header">
        <button type="button">First focus target</button>
        <button type="button">Second focus target</button>
      </div>
    </template>
  </TrModelSelector>
</template>
