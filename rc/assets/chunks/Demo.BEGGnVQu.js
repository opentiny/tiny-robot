const e=`<script setup lang="ts">
import '@opentiny/tiny-robot-styles'
import { shallowRef } from 'vue'
import { TrModelSelector } from '@opentiny/tiny-robot'
import { models } from './data'

const model = shallowRef<string | null>('general-pro')
<\/script>

<template>
  <div class="model-selector-slots-demo">
    <tr-model-selector
      v-model="model"
      :models="models"
      searchable
      search-placeholder="搜索模型"
      panel-class="model-selector-custom-panel"
    >
      <template #header="{ query }">
        <div class="model-selector-slots-demo__header">
          <strong>选择工作模型</strong>
          <small>{{ query ? \`正在搜索：\${query}\` : '根据当前任务选择合适的模型' }}</small>
        </div>
      </template>

      <template #item="{ option, selected }">
        <span class="model-selector-slots-demo__item">
          <span>
            <strong>{{ option.label }}</strong>
            <small>{{ option.description }}</small>
          </span>
          <span v-if="selected" class="model-selector-slots-demo__selected">当前</span>
        </span>
      </template>

      <template #empty="{ query }">
        <span class="model-selector-slots-demo__empty">没有找到“{{ query }}”，请尝试其他关键词。</span>
      </template>

      <template #footer="{ option, close }">
        <div class="model-selector-slots-demo__footer">
          <small>已选择：{{ option?.label ?? '暂无' }}</small>
          <button type="button" @click="close">完成</button>
        </div>
      </template>
    </tr-model-selector>
  </div>
</template>

<style scoped>
/* @example-styles */
</style>
`;export{e as default};
