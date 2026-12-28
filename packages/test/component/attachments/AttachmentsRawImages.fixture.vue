<script setup lang="ts">
import { ref } from 'vue'
import { TrAttachments, type Attachment, type DisplayVariant } from '@opentiny/tiny-robot'

const props = defineProps<{ variant?: DisplayVariant; omitId?: boolean }>()

const image = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNQbDgBAAIvAWoJhXGmAAAAAElFTkSuQmCC'
const makeFile = (name: string) =>
  new File([Uint8Array.from(atob(image), (byte) => byte.charCodeAt(0))], name, { type: 'image/png' })

const rawFile = makeFile('original.png')
const hostedFile = makeFile('hosted.png')
const items = ref<Attachment[]>([
  { id: 'local', name: 'Display.png', size: 123, fileType: 'image', status: 'success', rawFile },
  { id: props.omitId ? undefined : 'hosted', rawFile: hostedFile, url: URL.createObjectURL(hostedFile) },
])
const previewed = ref<unknown[]>([])

function recordPreview(_event: MouseEvent, file: Attachment) {
  previewed.value = [file.id, file.name, file.size, file.fileType, file.status, file.rawFile === rawFile, file.url]
}

function replaceFile() {
  items.value = items.value.map((file) =>
    file.id === 'local' ? { ...file, rawFile: makeFile('replacement.png') } : file,
  )
}

function updateOther() {
  items.value[0].message = 'updated'
}

function replaceHostedUrl() {
  items.value = items.value.map((file) =>
    file.rawFile === hostedFile ? { ...file, url: 'data:image/png;base64,' + image } : file,
  )
}

function renameHosted(withId: boolean) {
  items.value = items.value.map((file) =>
    file.rawFile === hostedFile ? { ...file, name: 'renamed.png', id: withId ? 'assigned' : file.id } : file,
  )
}

function prependCopy() {
  items.value.unshift({ ...items.value[1], id: 'copy', status: 'uploading' })
}
</script>

<template>
  <main>
    <TrAttachments
      v-model:items="items"
      :variant="variant"
      :file-matchers="[{ type: 'custom', matcher: (file) => typeof file === 'string' && file.endsWith('.custom') }]"
      @preview="recordPreview"
    />
    <button type="button" @click="items = items.map((file) => ({ ...file }))">Refresh images</button>
    <button type="button" @click="replaceFile">Replace image</button>
    <button type="button" @click="updateOther">Update other</button>
    <button type="button" @click="replaceHostedUrl">Replace hosted URL</button>
    <button type="button" @click="renameHosted(false)">Rename hosted</button>
    <button type="button" @click="renameHosted(true)">Rename with ID</button>
    <button type="button" @click="prependCopy">Prepend copy</button>
    <button type="button" @click="items[0].status = 'success'">Finish copy</button>
    <button type="button" @click="items = items.filter((file) => file.rawFile !== hostedFile)">Remove hosted</button>
    <output data-testid="previewed">{{ JSON.stringify(previewed) }}</output>
  </main>
</template>
