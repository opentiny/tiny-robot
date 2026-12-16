<template>
  <div class="trace-details-demo">
    <p class="trace-details-demo__hint">默认选中请求记录，点击时间轴或列表可以查看 details。</p>
    <div ref="container" class="trace-details-demo__trace" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { createTrace, type TrajectoryInstance, type TrajectoryItem } from '@opentiny/tiny-robot/vanilla'
import '@opentiny/tiny-robot/vanilla/style.css'

const container = ref<HTMLElement>()
let trace: TrajectoryInstance | undefined

const items: TrajectoryItem[] = [
  {
    id: 'order-request',
    type: 'info',
    label: '请求',
    message: '读取订单状态和物流信息',
    startTime: 0,
    endTime: 680,
    details: {
      status: 'success',
      source: '订单助手',
      model: 'DeepSeek-V3',
      request: { orderId: 'TR-1001', action: '查询物流状态' },
      usage: { inputTokens: 86, outputTokens: 24, totalTokens: 110 },
      timing: { totalMs: 680, ttftMs: 210, generationMs: 470 },
    },
    meta: { requestId: 'request-1001', traceId: 'trace-order-1001' },
  },
  {
    id: 'order-result',
    type: 'success',
    label: '结果',
    message: '订单 TR-1001 已发货，包裹正在运输中',
    startTime: 680,
    endTime: 1200,
    details: {
      status: 'success',
      preview: '订单 TR-1001 已发货，包裹正在运输中。',
      output: { orderId: 'TR-1001', status: 'shipped' },
    },
    meta: { requestId: 'request-1001', source: 'order-service' },
  },
]

onMounted(() => {
  trace = createTrace({ container: container.value!, items, selectedId: 'order-request' })
})

onBeforeUnmount(() => trace?.destroy())
</script>

<style scoped>
.trace-details-demo__hint {
  margin: 0 0 10px;
  color: var(--vp-c-text-2);
  font-size: 13px;
}

.trace-details-demo__trace {
  min-height: 220px;
}
</style>
