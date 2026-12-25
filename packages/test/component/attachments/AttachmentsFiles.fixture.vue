<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
import { TrAttachments, type Attachment, type FileTypeMatcher } from '@opentiny/tiny-robot'

const props = defineProps<{
  customTypes?: boolean
  overrideIcons?: boolean
  preventDownload?: boolean
}>()
const rawFile = new File(['local attachment contents'], 'notes.txt', { type: 'text/plain' })
const items: Attachment[] = [{ id: 'notes', rawFile }]
if (props.customTypes) {
  items.push({ id: 'report', name: 'report.pdf', url: 'data:application/pdf,report' })
}
const MatcherIcon = defineComponent(() => () => h('span', 'Matcher icon'))
const OverrideIcon = defineComponent(() => () => h('span', 'Override icon'))
const fileMatchers: FileTypeMatcher[] = [
  {
    type: 'custom',
    matcher: (file) => /[.](txt|pdf)$/i.test(typeof file === 'string' ? file : file.name),
    icon: MatcherIcon,
  },
]
const calls = ref<unknown[][]>([])

function download(event: MouseEvent, file: Attachment) {
  calls.value.push(['download', event instanceof MouseEvent, event.type, file.id, file.rawFile === rawFile])
  if (props.preventDownload) event.preventDefault()
}
</script>

<template>
  <main>
    <TrAttachments
      :items="items"
      variant="card"
      :file-matchers="customTypes ? fileMatchers : undefined"
      :file-icons="overrideIcons ? { custom: OverrideIcon } : undefined"
      @download="download"
    />
    <output data-testid="calls">{{ JSON.stringify(calls) }}</output>
  </main>
</template>
