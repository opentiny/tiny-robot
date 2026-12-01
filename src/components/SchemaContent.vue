<script setup lang="ts">
import { computed, inject, onErrorCaptured, ref, watch } from 'vue'
import { DeltaPatcher } from '@opentiny/genui-sdk-core'
import SchemaRenderer from '@opentiny/tiny-schema-renderer'
import { useMessageContent, type BubbleContentRendererProps } from '@opentiny/tiny-robot'
import { useChatRenderContext } from '@opentiny/tiny-robot-chat'
import { parseSchema } from '../genui/schema'
import { queryContextKey } from '../genui/context'

const props = defineProps<BubbleContentRendererProps>()
const { content } = useMessageContent(props)
const renderContext = useChatRenderContext(props)
const context = inject(queryContextKey)
const renderError = ref('')
const submitError = ref('')
const submitting = ref(false)
const complete = computed(() => content.value.closed === true && renderContext?.streamState.value === 'finished')
const streaming = computed(
  () => renderContext?.streamState.value === 'streaming' || (context?.busy.value && !complete.value),
)
const schema = ref<ReturnType<typeof parseSchema>>()
const schemaError = ref('')
const patcher = new DeltaPatcher({ requiredCompleteFieldSelectors: ['componentName', 'type', ':empty:object'] })
watch(
  () => [String(content.value.text ?? ''), complete.value] as const,
  ([text, isComplete]) => {
    try {
      const nextSchema = parseSchema(text, isComplete)
      schemaError.value = ''
      schema.value = schema.value
        ? (patcher.patchWithDelta(schema.value, nextSchema, isComplete) as ReturnType<typeof parseSchema>)
        : nextSchema
    } catch (error) {
      if (isComplete) schemaError.value = error instanceof Error ? error.message : 'Schema 解析失败'
    }
  },
  { immediate: true },
)
const disabled = computed(() => !complete.value || context?.busy.value || submitting.value)
onErrorCaptured(() => {
  renderError.value = '卡片渲染失败，请查看原始数据'
  return false
})

async function submit(event: Event) {
  if (disabled.value || !context) return
  const form = event.target
  if (!(form instanceof HTMLFormElement) || form.dataset.action !== 'order-query') return
  const data = new FormData(form)
  const fields = {
    keyword: String(data.get('keyword') ?? '')
      .trim()
      .slice(0, 80),
    status: String(data.get('status') ?? ''),
  }
  if (!['', 'pending', 'completed'].includes(fields.status)) {
    submitError.value = '订单状态无效'
    return
  }
  submitting.value = true
  submitError.value = ''
  try {
    if (!(await context.submit(fields))) submitError.value = '消息未发送，请重试'
  } catch {
    submitError.value = '提交失败，请重试'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section class="genui-card" aria-label="生成的界面" @submit.prevent="submit">
    <p v-if="!complete && !streaming" class="card-status">界面内容未完整生成，请重新发送</p>
    <p v-if="renderError || (complete && schemaError)" role="alert">{{ renderError || schemaError }}</p>
    <fieldset v-else-if="schema" :disabled="disabled">
      <SchemaRenderer :schema="schema" />
    </fieldset>
    <p v-if="submitError" role="alert">{{ submitError }}</p>
    <details v-if="complete && (schemaError || renderError)">
      <summary>查看原始 Schema</summary>
      <pre>{{ content.text }}</pre>
    </details>
  </section>
</template>

<style scoped>
.genui-card {
  box-sizing: border-box;
  padding: 20px;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  background: var(--tr-bg-color, #fff);
  color: var(--tr-text-primary, #1f2937);
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.06),
    0 8px 24px rgba(15, 23, 42, 0.08);
  width: 480px;
  max-width: 100%;
  overflow: auto;
}
fieldset {
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;
}
.genui-card :deep(fieldset h3) {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.4;
  color: #0f172a;
}
.genui-card :deep(fieldset p) {
  margin: 0 0 16px;
  font-size: 14px;
  line-height: 1.6;
  color: #64748b;
}
.genui-card :deep(form),
.genui-card :deep(label) {
  display: grid;
  gap: 10px;
}
.genui-card :deep(form) {
  gap: 16px;
}
.genui-card :deep(input),
.genui-card :deep(select) {
  box-sizing: border-box;
  height: 40px;
  padding: 0 12px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: #fff;
  font: inherit;
  font-size: 14px;
  color: #0f172a;
  width: 100%;
}
.genui-card :deep(input:focus),
.genui-card :deep(select:focus) {
  border-color: #2563eb;
  outline: none;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
}
.genui-card :deep(input::placeholder) {
  color: #94a3b8;
}
.genui-card :deep(button) {
  box-sizing: border-box;
  height: 40px;
  padding: 0 16px;
  border: 1px solid #2563eb;
  border-radius: 8px;
  background: #2563eb;
  color: #fff;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.genui-card :deep(button:not(:disabled):hover) {
  background: #1d4ed8;
  border-color: #1d4ed8;
}
.genui-card :deep(button:disabled) {
  opacity: 0.5;
  cursor: default;
}
.genui-card :deep(table) {
  border-collapse: collapse;
  width: 100%;
}
.genui-card :deep(th),
.genui-card :deep(td) {
  text-align: left;
  padding: 10px;
  border-bottom: 1px solid #e2e8f0;
}
pre {
  max-width: 100%;
  overflow: auto;
}
[role='alert'] {
  color: #b91c1c;
}
.card-status {
  color: #64748b;
}
</style>
