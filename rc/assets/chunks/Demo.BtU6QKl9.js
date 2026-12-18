const e=`<script setup lang="ts">
import '@opentiny/tiny-robot-styles'
import { TrModelSelector, type ModelSelectorTriggerTextContext } from '@opentiny/tiny-robot'
import { models } from './data'

function renderTriggerText({ model, featureValues }: ModelSelectorTriggerTextContext) {
  return featureValues.search ? \`\${model.label} · 联网\` : model.label
}
<\/script>

<template>
  <div class="model-selector-trigger-text-demo">
    <tr-model-selector default-value="general-model" :models="models" :render-trigger-text="renderTriggerText" />
  </div>
</template>

<style scoped>
/* @example-styles */
</style>
`;export{e as default};
