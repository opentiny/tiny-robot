<script setup lang="ts">
import { computed, onUnmounted, provide, ref, watch, watchEffect } from 'vue'
import {
  DEFAULT_THEME_STORAGE_KEY,
  DEFAULT_THEME_TARGET,
  readThemeData,
  resolveColorMode,
  writeThemeData,
} from '@opentiny/tiny-robot-core/theme-provider'
import { applyThemeToTarget, subscribeToSystemColorMode } from '@opentiny/tiny-robot-core/dom'
import { COLOR_MODE, RESOLVED_COLOR_MODE, SYSTEM_COLOR_MODE, THEME } from './constants'
import type { ColorMode, ThemeProviderProps } from './index.type'

const props = withDefaults(defineProps<ThemeProviderProps>(), {
  targetElement: DEFAULT_THEME_TARGET,
  storageKey: DEFAULT_THEME_STORAGE_KEY,
})

const innerTheme = defineModel<string>('theme', { default: '' })
const innerColorMode = defineModel<ColorMode>('colorMode', {
  default: 'auto',
  validator: (value) => ['light', 'dark', 'auto'].includes(value as ColorMode),
})

const stored = readThemeData(props.storage, props.storageKey)
if (stored.theme !== undefined) innerTheme.value = stored.theme
if (stored.colorMode !== undefined) innerColorMode.value = stored.colorMode

const systemMode = ref<'light' | 'dark'>('light')
if (typeof window !== 'undefined') {
  onUnmounted(subscribeToSystemColorMode(window, (mode) => (systemMode.value = mode)))
}

const resolvedColorMode = computed(() => resolveColorMode(innerColorMode.value, systemMode.value))

provide(THEME, innerTheme)
provide(COLOR_MODE, innerColorMode)
provide(RESOLVED_COLOR_MODE, resolvedColorMode)
provide(SYSTEM_COLOR_MODE, systemMode)

// 应用主题到指定选择器
watchEffect(
  () => {
    if (typeof document === 'undefined') return

    applyThemeToTarget(document, props.targetElement, innerTheme.value, resolvedColorMode.value)
  },
  { flush: 'post' },
)

watch(innerTheme, (newTheme) => {
  writeThemeData(props.storage, props.storageKey, { theme: newTheme })
})

watch(innerColorMode, (newColorMode) => {
  writeThemeData(props.storage, props.storageKey, { colorMode: newColorMode })
})
</script>

<template>
  <slot />
</template>
