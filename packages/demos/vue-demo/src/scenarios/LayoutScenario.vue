<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Layout,
  LayoutAsideToggle,
  ModelSelector,
  type LayoutAsideOpenDetail,
  type LayoutProps,
} from '@opentiny/tiny-robot'

const params = new URLSearchParams(window.location.search)
const props = { floating: params.get('variant') === 'floating', appendTo: params.get('appendTo') ?? undefined }
const mode = ref<'normal' | 'floating'>(props.floating ? 'floating' : 'normal')
const mounted = ref(true)
const accept = ref(false)
const leftOpen = ref(false)
const selected = ref<string | null>('first')
const calls = ref<unknown[][]>([])
const layoutProps = computed<LayoutProps>(() =>
  mode.value === 'floating'
    ? {
        mode: 'floating',
        defaultFloatingState: { placement: 'top-left', offsetX: 80, offsetY: 120, width: 420, height: 340 },
        floatingOptions: { resizable: true, minWidth: 320, minHeight: 240 },
      }
    : {
        mode: 'normal',
        leftAside: { open: leftOpen.value, expandedWidth: 180, minExpandedWidth: 140 },
        rightAside: { defaultOpen: true, expandedWidth: 180, minExpandedWidth: 140 },
      },
)

function openRequest(detail: LayoutAsideOpenDetail) {
  calls.value.push(['aside-open-change', detail])
}
function sideRequest(side: 'left' | 'right', detail: { open: boolean }) {
  calls.value.push([`${side}-aside-open-change`, detail])
  if (side === 'left' && accept.value) leftOpen.value = detail.open
}
function record(phase: string, detail: unknown) {
  calls.value.push([phase, detail])
}
</script>

<template>
  <section aria-label="Layout contract" style="min-height: 1200px">
    <button type="button" @click="accept = true">Accept sidebar requests</button>
    <button type="button" @click="leftOpen = !leftOpen">Toggle left sidebar from host</button>
    <button type="button" @click="mode = mode === 'normal' ? 'floating' : 'normal'">Toggle Layout mode</button>
    <button type="button" data-testid="layout-unmount" @click="mounted = !mounted">Toggle Layout mount</button>
    <div
      id="layout-explicit-overlay"
      data-testid="layout-explicit-overlay"
      style="position: relative; z-index: 10000"
    />
    <div style="height: 360px; width: 100%">
      <Layout
        v-if="mounted"
        v-bind="layoutProps"
        data-testid="layout-surface"
        @aside-open-change="openRequest"
        @left-aside-open-change="sideRequest('left', $event)"
        @right-aside-open-change="sideRequest('right', $event)"
        @floating-drag-start="record('drag-start', $event)"
        @floating-drag="record('drag', $event)"
        @floating-drag-end="record('drag-end', $event)"
        @floating-resize-start="record('resize-start', $event)"
        @floating-resize="record('resize', $event)"
        @floating-resize-end="record('resize-end', $event)"
      >
        <template v-if="mode === 'normal'" #left-aside
          ><div data-testid="layout-left-content">Left navigation</div></template
        >
        <template #header>
          <div style="height: 52px; display: flex; gap: 16px; align-items: center; padding: 0 20px">
            <template v-if="mode === 'normal'">
              <LayoutAsideToggle side="left"
                ><template #default="{ isOpen }"
                  ><span data-testid="layout-left-state">{{ isOpen ? 'Left open' : 'Left closed' }}</span></template
                ></LayoutAsideToggle
              >
              <Layout.AsideToggle side="right"
                ><template #default="{ isOpen }"
                  ><span data-testid="layout-right-state">{{ isOpen ? 'Right open' : 'Right closed' }}</span></template
                ></Layout.AsideToggle
              >
            </template>
            <ModelSelector
              v-model="selected"
              :models="[
                { id: 'first', label: 'First model' },
                { id: 'second', label: 'Second model' },
              ]"
              :append-to="props.appendTo"
              data-testid="layout-model-selector"
            />
          </div>
        </template>
        <template #main>
          <div
            data-testid="layout-inner-scroll"
            tabindex="0"
            aria-label="Layout messages"
            style="height: 100%; overflow: auto; overscroll-behavior: contain"
          >
            <div v-for="index in 50" :key="index" style="height: 32px; padding-inline: 20px; box-sizing: border-box">
              Message {{ index }}
            </div>
          </div>
        </template>
        <template v-if="mode === 'normal'" #right-aside
          ><div data-testid="layout-right-content">Right panel</div></template
        >
        <template #footer><div style="height: 24px">Layout footer</div></template>
      </Layout>
    </div>
    <output data-testid="layout-calls">{{ JSON.stringify(calls) }}</output>
    <output data-testid="layout-selected">{{ selected }}</output>
  </section>
</template>
