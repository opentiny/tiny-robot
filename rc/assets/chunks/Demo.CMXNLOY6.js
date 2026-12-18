const e=`<script setup lang="ts">
import '@opentiny/tiny-robot-styles'
import { shallowRef } from 'vue'
import { TrModelSelector } from '@opentiny/tiny-robot'
import { IconArrowDown } from '@opentiny/tiny-robot-svgs'
import { models } from './data'

const model = shallowRef<string | null>('general-model')
<\/script>

<template>
  <div class="model-selector-trigger-demo">
    <tr-model-selector v-model="model" :models="models">
      <template #trigger="{ text, open }">
        <span class="model-selector-trigger-demo__content">
          <span class="model-selector-trigger-demo__badge" aria-hidden="true">AI</span>
          <span class="model-selector-trigger-demo__label">{{ text }}</span>
          <IconArrowDown
            class="model-selector-trigger-demo__arrow"
            :class="{ 'is-open': open }"
            aria-hidden="true"
            focusable="false"
          />
        </span>
      </template>
    </tr-model-selector>
  </div>
</template>

<style scoped>
/* @example-styles */
</style>
`;export{e as default};
