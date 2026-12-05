<script setup lang="ts">
import { ref } from 'vue'
import { TrSender as Sender } from '@opentiny/tiny-robot'

const content = ref('')
const submitted = ref('')
const sender = ref<InstanceType<typeof Sender> | null>(null)

function submit() {
  sender.value?.submit()
}

function readContent() {
  content.value = sender.value?.getContent() ?? ''
}

function setExternalContent() {
  content.value = 'a\n\n\nb'
}
</script>

<template>
  <div>
    <Sender ref="sender" v-model="content" mode="multiple" @submit="(text) => (submitted = text)" />
    <output data-testid="model">{{ content }}</output>
    <output data-testid="submitted">{{ submitted }}</output>
    <button data-testid="submit" type="button" @click="submit">Submit</button>
    <button data-testid="read" type="button" @click="readContent">Read</button>
    <button data-testid="set-external" type="button" @click="setExternalContent">Set external value</button>
  </div>
</template>
