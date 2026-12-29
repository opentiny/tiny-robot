<script setup lang="ts">
import { ref } from 'vue'
import { TrAskUserOptions } from '@opentiny/tiny-robot'

defineProps<{ mode: 'single' | 'multiple'; clearOnUpdate?: boolean }>()
const requested = ref<string | string[]>()
const options = [
  { label: 'Vue', value: 'vue' },
  { label: 'React', value: 'react' },
]
</script>

<template>
  <div>
    <TrAskUserOptions
      v-if="mode === 'single'"
      :options="options"
      :model-value="clearOnUpdate && requested ? undefined : 'vue'"
      @update:model-value="requested = $event"
    />
    <TrAskUserOptions
      v-else
      mode="multiple"
      :options="options"
      :model-value="['vue']"
      @update:model-value="requested = $event"
    />
    <output>{{ JSON.stringify(requested) }}</output>
  </div>
</template>
