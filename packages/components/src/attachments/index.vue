<script setup lang="ts">
import { watch, ref, computed, onBeforeUnmount } from 'vue'
import {
  DEFAULT_ATTACHMENT_ACTIONS,
  getAttachmentVariant,
  normalizeAttachments,
} from '@opentiny/tiny-robot-core/attachments'
import '@opentiny/tiny-robot-styles/attachments.css'
import { useImagePreview } from './composables'
import { AttachmentListEmits, AttachmentListProps, Attachment, ActionButton } from './index.type'
import FileCard from './components/FileCard.vue'
import { useSenderContentRegistration } from '../shared/composables'

const props = withDefaults(defineProps<AttachmentListProps>(), {
  variant: 'auto',
  actions: () => DEFAULT_ATTACHMENT_ACTIONS.map((action) => ({ ...action })),
  fileMatchers: () => [],
})

const emit = defineEmits<AttachmentListEmits>()

// 文件列表管理
const fileList = ref<Attachment[]>(props.items || [])
const removedIds = new Set<Attachment['id']>()

// 自动检测 listType
const actualListType = computed(() => getAttachmentVariant(fileList.value, props.variant))

// 图片预览逻辑
const { handlePreview, renderPreview } = useImagePreview(fileList, emit, { enableDownload: true })

function handlePreviewAction(event: MouseEvent, file: Attachment, handler: ActionButton['handler']) {
  // The handler can synchronously unmount the originating FileCard.
  const files = fileList.value.slice()
  handler?.(file)
  handlePreview(event, file, files)
}

// 移除文件
function handleRemove(file: Attachment) {
  if (props.disabled) return

  const index = fileList.value.findIndex((item) => item.id === file.id)
  if (index !== -1) {
    removedIds.add(file.id)
    fileList.value.splice(index, 1)
    emit('remove', file)
    emit('update:items', fileList.value)
  }
}

// 下载文件
function handleDownload(event: MouseEvent, file: Attachment) {
  emit('download', event, file)
}

// 重试上传
function handleRetry(file: Attachment) {
  emit('retry', file)
}

// 处理自定义操作按钮事件
function handleAction(payload: { action: ActionButton; file: Attachment }) {
  emit('action', payload)
}

const wrapClass = computed(() => (props.wrap ? 'wrap' : 'no-wrap'))

const registerSenderContent = useSenderContentRegistration()
const unregisterSenderContent = registerSenderContent?.('attachments', fileList)

onBeforeUnmount(() => {
  unregisterSenderContent?.()
})

// 监听props.items变化
watch(
  () => props.items,
  () => removedIds.clear(),
  { deep: true, flush: 'sync' },
)

watch(
  [() => props.items, () => props.fileMatchers],
  ([newItems, matchers]) => {
    fileList.value = normalizeAttachments(newItems, matchers)
      .filter((file) => !removedIds.has(file.id))
      .map(({ id, name, url, rawFile, status, message, fileType, size }) => {
        // Keep the legacy Vue payload shape for events and Sender registration.
        const fields = { id, name, status, message, fileType, size }
        return rawFile ? { ...fields, rawFile, url } : { ...fields, url: url! }
      })
  },
  { deep: true, immediate: true },
)
</script>

<template>
  <div class="tr-attachments">
    <div v-if="fileList.length > 0" :class="['tr-attachments__file-list', wrapClass]" @click.stop>
      <FileCard
        v-for="file in fileList"
        :key="file.id"
        :file="file"
        :variant="actualListType"
        :file-icons="fileIcons"
        :disabled="disabled"
        :actions="actions"
        :show-status="true"
        :file-matchers="fileMatchers"
        @remove="handleRemove"
        @preview="handlePreview"
        @preview-action="handlePreviewAction"
        @download="handleDownload"
        @retry="handleRetry"
        @action="handleAction"
      />
    </div>

    <!-- 图片预览组件 -->
    <Component :is="renderPreview()" />
  </div>
</template>
