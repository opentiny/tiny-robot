<script setup lang="ts">
import { computed, nextTick, onMounted, shallowRef, watchEffect } from 'vue'
import { VUE_SCENARIOS } from './scenarios'
import BasicVisual from './visual/BasicVisual.vue'
import ChatCoreVisual from './visual/ChatCoreVisual.vue'
import LayoutNavVisual from './visual/LayoutNavVisual.vue'
import ExtensionsVisual from './visual/ExtensionsVisual.vue'
import VanillaAndChatVisual from './visual/VanillaAndChatVisual.vue'

const params = new URLSearchParams(window.location.search)
const initialTheme = params.get('theme') === 'dark' ? 'dark' : 'light'
const activeScenario = params.get('component')?.trim() || 'infrastructure'
const activeScenarioComponent = VUE_SCENARIOS[activeScenario] ?? null
const scenarioVariant = params.get('scenario')?.trim() || 'default'
const isVisualMode = params.get('visual') === '1'

const colorMode = shallowRef<'light' | 'dark'>(initialTheme)
const visualReady = shallowRef(false)

watchEffect(() => {
  document.documentElement.dataset.trColorMode = colorMode.value
})

onMounted(async () => {
  await nextTick()
  visualReady.value = true
})

function toggleTheme() {
  colorMode.value = colorMode.value === 'light' ? 'dark' : 'light'
}

const BASIC_COMPONENTS = new Set([
  'infrastructure',
  'welcome',
  'prompts',
  'icon-button',
  'feedback',
  'anchor',
  'theme-provider',
])

const CHAT_CORE_COMPONENTS = new Set([
  'bubble',
  'sender',
  'sender-compat',
  'attachments',
  'suggestion-pills',
  'suggestion-popover',
  'dropdown-menu',
])

const LAYOUT_NAV_COMPONENTS = new Set([
  'history',
  'container',
  'layout',
  'layout-aside-toggle',
  'layout-proxy-scrollbar',
  'drag-overlay',
])

const EXTENSION_COMPONENTS = new Set([
  'model-selector',
  'mcp-server-picker',
  'mcp-add-form',
  'extension-manager',
  'mcp-extension-form',
  'mcp-extension-detail',
  'skill-import-form',
  'skill-extension-detail',
])

const VANILLA_CHAT_COMPONENTS = new Set(['quick-assist', 'chat'])

const WIDE_COMPONENTS = new Set([
  'layout',
  'layout-aside-toggle',
  'layout-proxy-scrollbar',
  'container',
  'extension-manager',
  'skill-extension-detail',
  'mcp-server-picker',
  'chat',
])

const stageClass = computed(() => ({
  'visual-stage': true,
  'visual-stage--compact': !WIDE_COMPONENTS.has(activeScenario),
}))
</script>

<template>
  <div
    v-if="isVisualMode"
    :class="stageClass"
    data-testid="visual-root"
    data-framework="vue"
    :data-component="activeScenario"
    :data-scenario="scenarioVariant"
    :data-tr-color-mode="colorMode"
    :data-visual-ready="String(visualReady)"
  >
    <BasicVisual
      v-if="BASIC_COMPONENTS.has(activeScenario)"
      :component="activeScenario"
      :scenario="scenarioVariant"
      :color-mode="colorMode"
    />
    <ChatCoreVisual
      v-else-if="CHAT_CORE_COMPONENTS.has(activeScenario)"
      :component="activeScenario"
      :scenario="scenarioVariant"
    />
    <LayoutNavVisual
      v-else-if="LAYOUT_NAV_COMPONENTS.has(activeScenario)"
      :component="activeScenario"
      :scenario="scenarioVariant"
    />
    <ExtensionsVisual
      v-else-if="EXTENSION_COMPONENTS.has(activeScenario)"
      :component="activeScenario"
      :scenario="scenarioVariant"
    />
    <VanillaAndChatVisual
      v-else-if="VANILLA_CHAT_COMPONENTS.has(activeScenario)"
      :component="activeScenario"
      :scenario="scenarioVariant"
      :color-mode="colorMode"
    />
    <section v-else class="visual-stage-box" data-testid="unknown-visual-scenario">
      <p>No Vue visual fixture registered for "{{ activeScenario }}/{{ scenarioVariant }}".</p>
    </section>
  </div>

  <main v-else class="demo-page" data-framework="vue" :data-scenario="activeScenario" :data-tr-color-mode="colorMode">
    <header class="demo-header">
      <h1>
        TinyRobot Multi-Framework Demo
        <span class="demo-badge" data-testid="framework-badge">Vue 3</span>
      </h1>
      <div class="demo-row">
        <span class="demo-output" data-testid="theme-status">{{ colorMode }}</span>
        <button type="button" data-testid="toggle-theme" @click="toggleTheme">Theme: {{ colorMode }}</button>
      </div>
    </header>

    <component :is="activeScenarioComponent" v-if="activeScenarioComponent" />

    <section v-else class="demo-card" data-testid="unknown-scenario">
      <h2>Unknown Scenario</h2>
      <p>No Vue harness registered for component "{{ activeScenario }}".</p>
    </section>
  </main>
</template>
