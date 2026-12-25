<script setup lang="ts">
import { createApp, h, onBeforeUnmount, onMounted, ref } from 'vue'
import { TrAttachments, type Attachment } from '@opentiny/tiny-robot'

const props = defineProps<{ url?: string; crossRealm?: boolean }>()
const host = ref<HTMLElement>()
const calls = ref<unknown[][]>([])
let disposed = false
const iframe = document.createElement('iframe')
if (props.crossRealm) document.body.appendChild(iframe)
const FileConstructor = props.crossRealm ? (iframe.contentWindow as Window & typeof globalThis).File : File
const rawFile = new FileConstructor(['content'], 'local.txt', { type: 'text/plain' })
const items: Attachment[] = [
  { id: 'local', rawFile, url: props.url, name: 'custom.txt', size: 42, fileType: 'pdf', message: 'host message' },
  { id: 'remote', url: '/remote.txt' },
]

function record(type: string, file: Attachment) {
  calls.value.push([type, file.rawFile === rawFile, file.rawFile instanceof File, { ...file, rawFile: undefined }])
}

const app = createApp({
  render: () =>
    h(TrAttachments, {
      items,
      variant: 'card',
      onDownload: (_event: MouseEvent, file: Attachment) => {
        record('download', file)
        if (props.crossRealm) _event.preventDefault()
        else {
          app.unmount()
          disposed = true
        }
      },
      onRemove: (file: Attachment) => record('remove', file),
      'onUpdate:items': (remaining: Attachment[]) => remaining.forEach((file) => record('remaining', file)),
    }),
})
onMounted(() => app.mount(host.value!))
onBeforeUnmount(() => {
  if (!disposed) app.unmount()
  iframe.remove()
})
</script>

<template>
  <main>
    <div ref="host" />
    <output data-testid="calls">{{ JSON.stringify(calls) }}</output>
  </main>
</template>
