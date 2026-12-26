<script setup lang="ts">
import { TrModelSelector } from '@opentiny/tiny-robot'
import { onMounted, shallowRef } from 'vue'

const open = shallowRef(false)
const closeRequests = shallowRef(0)
const shadowHost = shallowRef<HTMLElement | null>(null)
const frame = shallowRef<HTMLIFrameElement | null>(null)
const target = shallowRef<HTMLElement | undefined>(undefined)
let shadowTarget: HTMLElement

onMounted(() => {
  const root = shadowHost.value!.attachShadow({ mode: 'open' })
  shadowTarget = document.createElement('div')
  root.appendChild(shadowTarget)
})
</script>

<template>
  <button data-testid="toggle-open" @click="open = !open">Toggle open</button>
  <button data-testid="target-shadow" @click="target = shadowTarget">Move to shadow root</button>
  <button data-testid="target-frame" @click="target = frame?.contentDocument?.body">Move to frame</button>
  <output data-testid="close-requests">{{ closeRequests }}</output>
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
      <button type="button">First focus target</button>
      <button type="button">Second focus target</button>
    </template>
  </TrModelSelector>
</template>
