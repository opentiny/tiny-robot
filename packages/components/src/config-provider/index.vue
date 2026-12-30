<script setup lang="ts">
import {
  deriveLocaleView,
  withFallbackLocalePack,
  type I18nSnapshot,
  type I18nSource,
} from '@opentiny/tiny-robot-core/i18n'
import { computed, inject, onMounted, onScopeDispose, provide, shallowRef, watch } from 'vue'
import vueZhCN from '../locales/zh-CN'
import { LOCALE_CONTEXT_KEY, VUE_DEFAULT_LOCALE_VIEW } from './constants'
import type { ConfigProviderProps } from './index.type'

defineOptions({ name: 'TrConfigProvider' })

const props = defineProps<ConfigProviderProps>()

const parentLocale = inject(LOCALE_CONTEXT_KEY, null)

const externalState = shallowRef<{ source: I18nSource; snapshot: I18nSnapshot } | null>(null)
let unsubscribeExternal: (() => void) | null = null
let mounted = false
let warnedConflict = false

function cleanupExternal() {
  unsubscribeExternal?.()
  unsubscribeExternal = null
}

function subscribeExternal(source: I18nSource | undefined) {
  cleanupExternal()
  if (!source) {
    externalState.value = null
    return
  }
  unsubscribeExternal = source.subscribe(() => {
    externalState.value = { source, snapshot: source.getSnapshot() }
  })
  // Read after subscribe() succeeds so sources initializing state during subscribe() are reflected.
  externalState.value = { source, snapshot: source.getSnapshot() }
}

// Subscribe only after client mount so SSR renderToString reads snapshots directly without leaking listeners.
onMounted(() => {
  mounted = true
  if (props.i18n) {
    subscribeExternal(props.i18n)
  }
})

watch(
  () => props.i18n,
  (source) => {
    if (!mounted) {
      externalState.value = null
      return
    }
    subscribeExternal(source)
  },
)

onScopeDispose(() => {
  mounted = false
  // Release only our own subscription; never dispose an externally owned I18nSource.
  cleanupExternal()
})

const currentLocale = computed<I18nSnapshot>(() => {
  if (props.i18n) {
    if (
      import.meta.env.DEV &&
      !warnedConflict &&
      (props.locale !== undefined ||
        props.locales !== undefined ||
        props.messages !== undefined ||
        props.formats !== undefined ||
        props.fallbackLocale !== undefined ||
        props.fallbackMap !== undefined)
    ) {
      warnedConflict = true
      console.warn(
        '[TrConfigProvider] `i18n` is mutually exclusive with declarative locale props (`locale`, `locales`, `messages`, `formats`, `fallbackLocale`, `fallbackMap`). Using `i18n`.',
      )
    }
    const tracked = externalState.value
    const snapshot = tracked && tracked.source === props.i18n ? tracked.snapshot : props.i18n.getSnapshot()
    const base = withFallbackLocalePack(snapshot, vueZhCN)
    return props.dir !== undefined ? deriveLocaleView(base, { dir: props.dir }) : base
  }

  const parentSnap = parentLocale ? parentLocale.value : VUE_DEFAULT_LOCALE_VIEW
  return deriveLocaleView(parentSnap, {
    locale: props.locale,
    locales: props.locales,
    messages: props.messages,
    dir: props.dir,
    formats: props.formats,
    fallbackLocale: props.fallbackLocale,
    fallbackMap: props.fallbackMap,
  })
})

provide(LOCALE_CONTEXT_KEY, currentLocale)
</script>

<template>
  <slot />
</template>
