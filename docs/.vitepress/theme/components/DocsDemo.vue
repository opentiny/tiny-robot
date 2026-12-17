<script setup lang="ts">
import { MultiFrameworkExamplePreview } from '@opentiny/vitepress-plugin-multi-framework-demo/client'
import { useMediaQuery } from '@vueuse/core'
import { withBase } from 'vitepress'
import { computed, ref } from 'vue'
import quickAssistUrl from '../../../demos/quick-assist/vanilla.html?url&no-inline'
import quickAssistThemeUrl from '../../../demos/quick-assist/theme.html?url&no-inline'

const props = defineProps<{
  entry: string
  files?: string
  react?: string
  angular?: string
  sharedFiles?: string
  title?: string
  description?: string
  playground?: 'false'
  height?: string
  mobileHeight?: string
  minHeight?: string
  mobileMinHeight?: string
}>()

const htmlPreviews: Record<string, string> = {
  'quick-assist/vanilla.html': quickAssistUrl,
  'quick-assist/theme.html': quickAssistThemeUrl,
}
const mobile = useMediaQuery('(max-width: 640px)')
const height = computed(() => {
  const value = (mobile.value && props.mobileHeight) || props.height
  return value ? Number(value) : undefined
})
const minHeight = computed(() => {
  const value = (mobile.value && props.mobileMinHeight) || props.minHeight
  return value ? Number(value) : undefined
})
const hasFrameworkVariants = computed(() => Boolean(props.react || props.angular))
const htmlUrl = computed(() => htmlPreviews[props.entry])
const title = computed(() => props.title || `示例：${props.entry.split('/').at(-1)}`)
const opening = ref(false)
const error = ref(false)
const sources = import.meta.glob<string>('../../../demos/**/*.{vue,ts,css,html}', { query: '?raw', import: 'default' })

async function openPlayground() {
  const tab = window.open('about:blank', '_blank')
  error.value = !tab
  if (!tab) return
  tab.opener = null
  opening.value = true

  try {
    const { generateStore, getDefaultFiles } = await import('@opentiny/tiny-robot-playground/utils')
    const names = [
      ...new Set([
        props.entry,
        ...[props.files, props.sharedFiles].flatMap((list) => list?.split(',').map((file) => file.trim()) ?? []),
      ]),
    ]
    const folder = props.entry.slice(0, props.entry.lastIndexOf('/') + 1)
    const useEntryAsApp = names.every((name) => name.startsWith(folder))
    const srcRoot = new URL(withBase('/'), window.location.origin).href
    const playgroundNames = new Map(
      names.map((name) => {
        const filename = useEntryAsApp ? (name === props.entry ? 'App.vue' : name.slice(folder.length)) : name
        return [name, name.endsWith('.html') ? `${filename}.ts` : filename]
      }),
    )
    const files = await Promise.all(
      Array.from(playgroundNames, async ([name, filename]) => {
        let code = (await sources[`../../../demos/${name}`]()).replaceAll(
          'import.meta.env.BASE_URL',
          JSON.stringify(srcRoot),
        )
        if (name.endsWith('.html')) {
          // Vue REPL treats HTML files as pages. Export the markup as an editable string module.
          code =
            'export default `' + code.replaceAll('\\', '\\\\').replaceAll('`', '\\`').replaceAll('${', '\\${') + '`\n'
        } else if (!name.endsWith('.css')) {
          // Vue REPL resolves local imports from src/, including those in nested modules.
          code = code.replace(
            /(\b(?:from\s+|import\s+))(['"])(\.{1,2}\/[^'"\r\n]+)\2/g,
            (match, prefix, quote, specifier) => {
              const { pathname, search } = new URL(specifier, new URL(name, window.location.origin))
              const path = pathname.slice(1)
              if (search && !(search === '?raw' && path.endsWith('.html'))) return match
              const target = playgroundNames.get(path) ?? playgroundNames.get(`${path}.ts`)
              return target ? `${prefix}${quote}./${target}${quote}` : match
            },
          )
        }
        return { filename: `src/${filename}`, code }
      }),
    )
    if (!useEntryAsApp) {
      files.push({
        filename: 'src/App.vue',
        code: `<script setup>\nimport Demo from './${props.entry}'\n</` + 'script>\n<template><Demo /></template>',
      })
    }
    const css = getDefaultFiles().find((file) => file.filename === 'src/index.css')
    if (css) files.push(css)

    const { store } = generateStore({ files })
    tab.location.replace(withBase('/playground/') + store.serialize())
  } catch (cause) {
    console.error(cause)
    tab.close()
    error.value = true
  } finally {
    opening.value = false
  }
}
</script>

<template>
  <div class="docs-demo" :data-demo="entry">
    <MultiFrameworkExamplePreview
      class="docs-demo-preview"
      :example="entry"
      :framework="hasFrameworkVariants ? undefined : 'vue'"
      :src="htmlUrl"
      :title="title"
      :height="height"
      :min-height="minHeight"
    >
      <template #details>
        <div v-if="props.title || description" class="docs-demo-details example-description">
          <div v-if="props.title" class="docs-demo-title">
            <span>{{ props.title }}</span>
          </div>
          <p v-if="description">{{ description }}</p>
        </div>
      </template>
      <template #vue><slot /></template>
      <template v-if="react" #react><slot name="react" /></template>
      <template v-if="angular" #angular><slot name="angular" /></template>
      <template v-if="playground !== 'false' && !htmlUrl" #actions>
        <button
          type="button"
          :disabled="opening"
          :aria-label="hasFrameworkVariants ? 'Vue Playground' : 'Playground'"
          :title="hasFrameworkVariants ? 'Vue Playground' : 'Playground'"
          @click="openPlayground"
        >
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linejoin="round"
          >
            <path d="m6 5 12 7-12 7V5Z" />
          </svg>
        </button>
      </template>
    </MultiFrameworkExamplePreview>
    <p v-if="error" role="alert">无法打开 Playground，请允许弹出窗口后重试。</p>
  </div>
</template>

<style scoped>
.docs-demo-details {
  display: grid;
  gap: 2px;
  padding-block: 4px 6px;
}

.docs-demo-title {
  display: flex;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
  overflow-wrap: anywhere;
}

.docs-demo-title::before,
.docs-demo-title::after {
  content: '';
  border-top: 1px solid var(--vp-c-divider);
}

.docs-demo-title::before {
  flex: 0 0 12px;
}

.docs-demo-title::after {
  flex: 1;
}

.docs-demo-title span {
  padding-inline: 6px;
  border-radius: 4px;
  background: var(--vp-c-bg);
}

.docs-demo-details p {
  margin: 0 18px;
  font-size: 13px;
  line-height: 18px;
}

.docs-demo-preview :deep(.example-actions) {
  gap: 4px;
  padding-block: 2px;
  border-top-style: dashed;
}

.docs-demo-preview :deep(.example-actions > button) {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
}

.docs-demo-preview :deep(.example-actions svg) {
  display: block;
  width: 16px;
  height: 16px;
}
</style>
