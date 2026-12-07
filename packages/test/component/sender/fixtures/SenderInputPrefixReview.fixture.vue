<script setup lang="ts">
import { ref, watch } from 'vue'
import { Sender } from '@opentiny/tiny-robot'

const draft = ref('Draft message')
const filter = ref('')
const mode = ref<'single' | 'multiple'>('single')
const externalFocusTarget = ref<HTMLButtonElement | null>(null)

watch(
  mode,
  (value) => {
    if (value === 'multiple') externalFocusTarget.value?.focus()
  },
  { flush: 'post' },
)
</script>

<template>
  <div class="sender-review-fixture">
    <button ref="externalFocusTarget" data-testid="external-focus-target" type="button">外部控件</button>
    <button data-testid="switch-mode" type="button" @click="mode = 'multiple'">切换模式</button>
    <Sender v-model="draft" :mode="mode">
      <template #input-prefix>
        <input v-model="filter" data-testid="prefix-input" class="prefix-input" aria-label="Filter" />
      </template>
    </Sender>
    <output data-testid="draft-value">{{ draft }}</output>
  </div>
</template>

<style scoped>
.sender-review-fixture {
  width: 480px;
  max-width: 100%;
}

.prefix-input {
  box-sizing: border-box;
  width: 55px;
  height: 26px;
}
</style>
