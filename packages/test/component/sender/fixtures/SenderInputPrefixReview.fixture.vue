<script setup lang="ts">
import { ref } from 'vue'
import { Sender } from '@opentiny/tiny-robot'

const draft = ref('Draft message')
const filter = ref('')
</script>

<template>
  <div class="sender-review-fixture">
    <Sender v-model="draft">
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
