<script setup lang="ts">
import { reactive, ref } from 'vue'
import { TrAttachments, type Attachment } from '@opentiny/tiny-robot'

const url = ref('https://example.com/first.png')
const rawFile = ref(new File(['hello'], 'hello.txt', { type: 'text/plain' }))
const items: Attachment[] = [reactive({ url }), reactive({ rawFile })]
</script>

<template>
  <main>
    <TrAttachments :items="items" />
    <button type="button" @click="url = 'https://example.com/second.png'">Update URL</button>
  </main>
</template>
