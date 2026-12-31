<script setup lang="ts">
import { shallowRef } from 'vue'
import { TrSender } from '@opentiny/tiny-robot'

const showInputPrefix = shallowRef(true)
const mode = shallowRef<'single' | 'multiple'>('single')
</script>

<template>
  <div class="demo-container">
    <div class="demo-controls">
      <button class="demo-button" type="button" @click="mode = mode === 'single' ? 'multiple' : 'single'">
        切换到{{ mode === 'single' ? '多行' : '单行' }}模式
      </button>
      <button class="demo-button" type="button" @click="showInputPrefix = !showInputPrefix">
        {{ showInputPrefix ? '移除 input-prefix' : '添加 input-prefix' }}
      </button>
    </div>

    <tr-sender :mode="mode" placeholder="请输入内容...">
      <template v-if="showInputPrefix" #input-prefix>
        <span class="input-prefix-label">需求</span>
      </template>
    </tr-sender>
  </div>
</template>

<style scoped>
.demo-container {
  padding: 20px;
}

.demo-controls {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}

.demo-button {
  padding: 5px 10px;
  border: 1px solid var(--tr-border-color-default);
  border-radius: 6px;
  background: transparent;
  color: #666;
  cursor: pointer;
  font-size: 13px;
}

.demo-button:hover {
  border-color: var(--tr-border-color-hover);
  color: #1476ff;
}

.input-prefix-label {
  color: #1476ff;
  font-weight: 600;
}
</style>
