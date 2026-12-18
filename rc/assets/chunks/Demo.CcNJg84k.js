const e=`<script setup lang="ts">
import '@opentiny/tiny-robot-styles'
import { shallowRef } from 'vue'
import { TrModelSelector, type ModelSelectorOption } from '@opentiny/tiny-robot'
import { IconAi, IconAtom, IconThink } from '@opentiny/tiny-robot-svgs'

const model = shallowRef<string | null>('general-model')

const models = [
  { id: 'general-model', label: '通用模型', icon: IconAi },
  { id: 'reasoning-model', label: '推理模型', icon: IconThink },
  { id: 'lightweight-model', label: '轻量模型', icon: IconAtom },
] satisfies readonly ModelSelectorOption[]
<\/script>

<template>
  <div class="model-selector-basic-demo">
    <tr-model-selector v-model="model" :models="models" />
    <span class="model-selector-basic-demo__status" aria-live="polite">当前模型：{{ model }}</span>
  </div>
</template>

<style scoped>
/* @example-styles */
</style>
`;export{e as default};
