<template>
  <div class="trace-range-demo">
    <p class="trace-range-demo__hint">
      先点击时间轴轨道下方的真正背景空白，查看范围高亮和范围值；相邻片段之间的白色分隔线属于片段边界，点击会选中记录。也可以在时间轴区域按住并拖拽选择自定义范围。
    </p>
    <div ref="container" class="trace-range-demo__content" />
    <div class="trace-range-demo__status" role="status" aria-live="polite">
      {{ rangeText }}
    </div>
    <button type="button" :disabled="selectedRange === null" @click="clearRange">清除时间范围</button>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
  createTrace,
  type TrajectoryEvent,
  type TrajectoryInstance,
  type TrajectoryItem,
  type TrajectoryRangeSelection,
} from '@opentiny/tiny-robot/vanilla'
import '@opentiny/tiny-robot/vanilla/style.css'

const container = ref<HTMLElement>()
const selectedRange = ref<TrajectoryRangeSelection | null>(null)
const rangeText = ref('尚未选择时间范围')
let trace: TrajectoryInstance | undefined

const items: TrajectoryItem[] = [
  { id: 'prepare', type: 'info', label: '准备', message: '准备执行环境', startTime: 0, endTime: 1_000 },
  { id: 'request', type: 'success', label: '请求', message: '发送模型请求', startTime: 1_000, endTime: 2_600 },
  { id: 'tool', type: 'analysis', label: '工具', message: '执行工具调用', startTime: 2_600, endTime: 4_200 },
  { id: 'complete', type: 'success', label: '完成', message: '整理最终结果', startTime: 4_200, endTime: 5_200 },
]

function formatRange(range: TrajectoryRangeSelection): string {
  return `已选择时间范围：${Math.round(range.startTime)}ms - ${Math.round(range.endTime)}ms`
}

function handleEvent(event: TrajectoryEvent): void {
  if (event.type !== 'rangeSelect') return
  selectedRange.value = event.range
  rangeText.value = event.range ? formatRange(event.range) : '尚未选择时间范围'
}

function clearRange(): void {
  trace?.clearRangeSelection()
}

onMounted(() => {
  trace = createTrace({
    container: container.value!,
    items,
    onEvent: handleEvent,
  })
})

onBeforeUnmount(() => trace?.destroy())
</script>

<style scoped>
.trace-range-demo {
  width: 100%;
}

.trace-range-demo__hint,
.trace-range-demo__status {
  margin: 0 0 12px;
  color: var(--vp-c-text-2);
  font-size: 14px;
}

.trace-range-demo__content {
  width: 100%;
}

.trace-range-demo button {
  padding: 6px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  cursor: pointer;
}

.trace-range-demo button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
</style>
