<script setup lang="ts">
import { ref, watch } from 'vue'
import { Sender } from '@opentiny/tiny-robot'

const draft = ref('Draft message')
const filter = ref('')
const mode = ref<'single' | 'multiple'>('single')
const externalFocusTarget = ref<HTMLButtonElement | null>(null)
const secondPrefixInput = ref<HTMLInputElement | null>(null)
const focusSecondPrefixOnModeChange = ref(false)

const switchModeAndFocusSecondPrefix = () => {
  focusSecondPrefixOnModeChange.value = true
  mode.value = 'multiple'
}

watch(
  mode,
  (value) => {
    if (value !== 'multiple') return

    if (focusSecondPrefixOnModeChange.value) {
      secondPrefixInput.value?.focus()
    } else {
      externalFocusTarget.value?.focus()
    }
  },
  { flush: 'post' },
)
</script>

<template>
  <div class="sender-review-fixture">
    <button ref="externalFocusTarget" data-testid="external-focus-target" type="button">外部控件</button>
    <button data-testid="switch-mode" type="button" @click="mode = 'multiple'">切换模式</button>
    <button data-testid="switch-mode-focus-second-prefix" type="button" @click="switchModeAndFocusSecondPrefix">
      切换并聚焦第二个前缀控件
    </button>
    <Sender v-model="draft" :mode="mode">
      <template #input-prefix>
        <input v-model="filter" data-testid="prefix-input" class="prefix-input" aria-label="Filter" />
        <input
          ref="secondPrefixInput"
          data-testid="second-prefix-input"
          class="prefix-input"
          aria-label="Second filter"
        />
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
