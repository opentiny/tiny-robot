const e=`<script setup lang="ts">
import '@opentiny/tiny-robot-styles'
import { shallowRef } from 'vue'
import { TrModelSelector, type ModelSelectorFeatureValues, type ModelSelectorSnapshot } from '@opentiny/tiny-robot'
import { initialFeatureValues, models } from './data'

const featureValues = shallowRef<ModelSelectorFeatureValues>(initialFeatureValues)
const demoVersion = shallowRef(0)

function handleChange(current: ModelSelectorSnapshot) {
  featureValues.value = current.featureValues
}

function reset() {
  demoVersion.value += 1
  featureValues.value = initialFeatureValues
}
<\/script>

<template>
  <div class="model-selector-feature-demo">
    <div class="model-selector-feature-demo__result">
      <div>当前模型的有效值 · featureValues</div>
      <pre aria-live="polite">{{ JSON.stringify(featureValues, null, 2) }}</pre>
    </div>
    <div class="model-selector-feature-demo__actions">
      <tr-model-selector
        :key="demoVersion"
        default-value="a"
        :models="models"
        :default-feature-values="initialFeatureValues"
        :close-on-select="false"
        @change="handleChange"
      />
      <button type="button" class="model-selector-feature-demo__reset" @click="reset">重置示例</button>
    </div>
  </div>
</template>

<style scoped>
/* @example-styles */
</style>
`;export{e as default};
