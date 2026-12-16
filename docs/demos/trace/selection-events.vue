<template>
  <div class="trace-selection-demo">
    <div class="trace-selection-demo__controls">
      <button type="button" @click="selectLatest">选中最后一条</button>
      <button type="button" @click="clearSelection">清除选中</button>
      <span aria-live="polite">{{ eventText }}</span>
    </div>
    <div ref="container" class="trace-selection-demo__trace" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { createTrace, type TrajectoryInstance, type TrajectoryItem } from '@opentiny/tiny-robot/vanilla'
import '@opentiny/tiny-robot/vanilla/style.css'

const container = ref<HTMLElement>()
const eventText = ref('当前选中：模型请求')
let trace: TrajectoryInstance | undefined

const items: TrajectoryItem[] = [
  {
    id: 'request',
    type: 'info',
    label: '请求',
    message: '读取用户问题和会话上下文',
    startTime: 0,
    endTime: 680,
  },
  {
    id: 'response',
    type: 'success',
    label: '回复',
    message: '生成回答并写入消息列表',
    startTime: 680,
    endTime: 1920,
  },
]

onMounted(() => {
  trace = createTrace({
    container: container.value!,
    items,
    selectedId: 'request',
    onEvent: (event) => {
      if (event.type === 'select') eventText.value = event.item ? `当前选中：${event.item.label}` : '当前没有选中项'
    },
  })
})

function selectLatest(): void {
  trace?.select(items[items.length - 1].id)
}

function clearSelection(): void {
  trace?.clearSelection()
}

onBeforeUnmount(() => trace?.destroy())
</script>

<style scoped>
.trace-selection-demo__controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
  color: var(--vp-c-text-2);
  font-size: 13px;
}

.trace-selection-demo__controls button {
  padding: 5px 10px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  cursor: pointer;
}

.trace-selection-demo__trace {
  min-height: 180px;
}
</style>
