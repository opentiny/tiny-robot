<template>
  <div class="trace-custom-details-demo">
    <p class="trace-custom-details-demo__hint">选中不同记录，右侧详情会按业务字段展示。</p>
    <div ref="container" class="trace-custom-details-demo__trace" />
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
    message: '订单查询接口 P95 升高',
    startTime: 0,
    endTime: 820,
    details: { status: 'success', source: 'order-query', model: 'trace-demo-model' },
  },
  {
    id: 'database-check',
    type: 'warning',
    label: '排查',
    message: '检查数据库查询和连接池指标',
    startTime: 820,
    endTime: 1960,
    details: { status: 'running', source: 'observability', model: 'trace-demo-model' },
  },
  {
    id: 'recommendation',
    type: 'success',
    label: '建议',
    message: '优先检查慢查询与执行计划',
    startTime: 1960,
    endTime: 2580,
    details: { status: 'success', source: 'assistant', model: 'trace-demo-model' },
  },
]

function appendField(document: Document, parent: HTMLElement, label: string, value: string): void {
  const row = document.createElement('div')
  row.className = 'tr-trajectory__detail-field'
  const name = document.createElement('dt')
  name.className = 'tr-trajectory__detail-label'
  name.textContent = label
  const content = document.createElement('dd')
  content.className = 'tr-trajectory__detail-content'
  const valueElement = document.createElement('span')
  valueElement.className = 'tr-trajectory__detail-value'
  valueElement.textContent = value
  content.append(valueElement)
  row.append(name, content)
  parent.append(row)
}

onMounted(() => {
  trace = createTrace({
    container: container.value!,
    items,
    selectedId: 'order-request',
    renderDetails: ({ document, item }) => {
      const body = document.createElement('dl')
      body.className = 'tr-trajectory__details-fields'
      appendField(document, body, '记录', String(item.label ?? item.type))
      appendField(document, body, '状态', String(item.details?.status ?? '未知'))
      appendField(document, body, '数据源', String(item.details?.source ?? '未指定'))
      appendField(
        document,
        body,
        '处理建议',
        item.id === 'recommendation' ? '核对慢查询与索引命中情况' : '继续采集相关指标',
      )
      return body
    },
  })
})

onBeforeUnmount(() => trace?.destroy())
</script>

<style scoped>
.trace-custom-details-demo__hint {
  margin: 0 0 10px;
  color: var(--vp-c-text-2);
  font-size: 13px;
}

.trace-custom-details-demo__trace {
  min-height: 280px;
}
</style>
