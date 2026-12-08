<script setup lang="ts">
import { ref } from 'vue'
import { Sender } from '@opentiny/tiny-robot'

const draft = ref('Draft message')
const mode = ref<'single' | 'multiple'>('single')
</script>

<template>
  <div class="sender-review-fixture">
    <Sender v-model="draft" :mode="mode">
      <template #input-prefix>
        <button v-if="mode === 'multiple'" data-testid="prefix-button" type="button">选项</button>
        <input data-testid="uncontrolled-prefix-input" aria-label="筛选" @input="mode = 'multiple'" />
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

[data-testid='uncontrolled-prefix-input'] {
  box-sizing: border-box;
  width: 55px;
  height: 26px;
}
</style>
