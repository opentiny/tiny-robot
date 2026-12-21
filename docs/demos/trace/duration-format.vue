<template>
  <div class="trace-duration-demo">
    <label class="trace-duration-demo__control">
      <span>时长格式</span>
      <select v-model="durationFormat" aria-label="选择时长格式" @change="updateDurationFormat">
        <option value="compact">compact：紧凑格式</option>
        <option value="clock">clock：时钟格式</option>
        <option value="none">none：隐藏时长</option>
      </select>
    </label>
    <div ref="container" class="trace-duration-demo__content" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
  createTrace,
  type TrajectoryDurationFormat,
  type TrajectoryInstance,
  type TrajectoryItem,
} from '@opentiny/tiny-robot/vanilla'
import '@opentiny/tiny-robot/vanilla/style.css'

const container = ref<HTMLElement>()
const durationFormat = ref<TrajectoryDurationFormat>('compact')
let trace: TrajectoryInstance | undefined

const items: TrajectoryItem[] = [
  { id: 'fast', type: 'info', label: '短任务', message: '快速完成参数校验', startTime: 0, endTime: 420 },
  { id: 'normal', type: 'success', label: '普通任务', message: '加载上下文并准备请求', startTime: 420, endTime: 1620 },
  { id: 'long', type: 'analysis', label: '长任务', message: '执行长耗时数据分析', startTime: 1620, endTime: 66620 },
]

onMounted(() => {
  trace = createTrace({ container: container.value!, durationFormat: durationFormat.value, items })
})

function updateDurationFormat(): void {
  trace?.updateOptions({ durationFormat: durationFormat.value })
}

onBeforeUnmount(() => trace?.destroy())
</script>

<style scoped>
.trace-duration-demo {
  width: 100%;
}

.trace-duration-demo__control {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  color: var(--vp-c-text-2);
  font-size: 14px;
}

.trace-duration-demo__control select {
  padding: 4px 8px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
}

.trace-duration-demo__content {
  width: 100%;
}
</style>
