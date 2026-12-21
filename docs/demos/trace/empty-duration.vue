<template>
  <div class="trace-empty-demo">
    <div class="trace-empty-demo__controls">
      <button type="button" @click="toggleItems">{{ showItems ? '显示空状态' : '显示记录' }}</button>
      <span>自定义时长：阶段 · 680ms</span>
    </div>
    <div ref="container" class="trace-empty-demo__trace" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { createTrace, type TrajectoryInstance, type TrajectoryItem } from '@opentiny/tiny-robot/vanilla'
import '@opentiny/tiny-robot/vanilla/style.css'

const container = ref<HTMLElement>()
const showItems = ref(true)
let trace: TrajectoryInstance | undefined

const items: TrajectoryItem[] = [
  { id: 'prepare', type: 'info', label: '准备', message: '加载会话上下文', startTime: 0, endTime: 680 },
  { id: 'reply', type: 'success', label: '回复', message: '整理最终答复', startTime: 680, endTime: 1920 },
]

onMounted(() => {
  trace = createTrace({
    container: container.value!,
    items,
    messages: { empty: '当前没有可显示的执行记录' },
    formatDuration: (duration, item) => `${item.label ?? item.type} · ${duration}ms`,
  })
})

function toggleItems(): void {
  showItems.value = !showItems.value
  trace?.setItems(showItems.value ? items : [])
}

onBeforeUnmount(() => trace?.destroy())
</script>

<style scoped>
.trace-empty-demo__controls {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  color: var(--vp-c-text-2);
  font-size: 13px;
}

.trace-empty-demo__controls button {
  padding: 5px 10px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  cursor: pointer;
}

.trace-empty-demo__trace {
  min-height: 180px;
}
</style>
