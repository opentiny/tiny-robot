<script setup lang="ts">
import { ref } from 'vue'
import { TrSender as Sender } from '@opentiny/tiny-robot'

const props = defineProps<{ withMention?: boolean }>()
const content = ref<string | undefined>(
  props.withMention
    ? '<p><span data-mention data-id="model-sync-user" data-label="Model Sync User" data-value="model-sync-user"></span></p>'
    : 'nihao',
)
const updateCount = ref(0)
const inputCount = ref(0)
const submitCount = ref(0)
</script>

<template>
  <div>
    <Sender
      v-model="content"
      :extensions="props.withMention ? [Sender.Mention] : []"
      @update:model-value="updateCount++"
      @input="inputCount++"
      @submit="submitCount++"
    />
    <input v-model="content" data-testid="model" />
    <button type="button" data-testid="clear-model-to-undefined" @click="content = undefined">clear model</button>
    <output data-testid="update-count">{{ updateCount }}</output>
    <output data-testid="input-count">{{ inputCount }}</output>
    <output data-testid="submit-count">{{ submitCount }}</output>
  </div>
</template>
