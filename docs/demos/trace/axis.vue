<template>
  <div class="trace-axis-demo">
    <p class="trace-axis-demo__hint">时间轴显示完整流程范围；并行工具作为独立区段叠加在主请求中，列表保留每条记录。</p>
    <div ref="container" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { createTrace, type TrajectoryInstance, type TrajectoryItem } from '@opentiny/tiny-robot/vanilla'
import '@opentiny/tiny-robot/vanilla/style.css'

const container = ref<HTMLElement>()
let trace: TrajectoryInstance | undefined

const items: TrajectoryItem[] = [
  { id: 'prepare', type: 'info', label: '准备', message: '加载上下文', startTime: 0, endTime: 800 },
  { id: 'request', type: 'analysis', label: '请求', message: '模型推理与生成', startTime: 800, endTime: 3_400 },
  { id: 'tool', type: 'warning', label: '工具', message: '并行检索订单信息', startTime: 1_500, endTime: 2_600 },
  { id: 'reply', type: 'success', label: '回复', message: '整理最终答复', startTime: 3_400, endTime: 4_000 },
]

onMounted(() => {
  trace = createTrace({ container: container.value!, items })
})
onBeforeUnmount(() => trace?.destroy())
</script>

<style scoped>
.trace-axis-demo__hint {
  margin: 12px 0;
  color: var(--vp-c-text-2);
  font-size: 14px;
}
</style>
