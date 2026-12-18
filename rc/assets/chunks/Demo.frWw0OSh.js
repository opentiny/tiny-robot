const e=`<script setup lang="ts">
import '@opentiny/tiny-robot-styles'
import { shallowRef } from 'vue'
import { TrModelSelector } from '@opentiny/tiny-robot'
import { models } from './data'

const model = shallowRef<string | null>('general-model')
const open = shallowRef(false)
<\/script>

<template>
  <div class="model-selector-controlled-demo">
    <tr-model-selector v-model="model" v-model:open="open" :models="models" />
    <button type="button" class="model-selector-controlled-demo__toggle" @click="open = !open">
      {{ open ? '收起面板' : '展开面板' }}
    </button>
    <span class="model-selector-controlled-demo__status" aria-live="polite">
      模型：{{ model }} · 面板：{{ open ? '展开' : '收起' }}
    </span>
  </div>
</template>

<style scoped>
/* @example-styles */
</style>
`;export{e as default};
