<script setup lang="ts">
import { watch, ref, computed, shallowReactive, onMounted, onBeforeUnmount, toRaw } from 'vue'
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
const removedKeys = new Set<symbol>()
let itemsRevision = 0
// 在预览资格过滤前保留内部身份，使状态更新和宿主补 ID 不会改变当前选择。
const attachmentKeys = new WeakMap<Attachment, symbol>()
let previousItems: { item: Attachment; id?: string; rawFile?: File; url?: string; name?: string; key: symbol }[] = []

// 自动检测 listType
const actualListType = computed(() => getAttachmentVariant(fileList.value, props.variant))

// 展示 URL 独立于附件数据，避免临时地址进入事件和 Sender 提交参数。
const imageUrls = shallowReactive(new Map<File, string>())
const getImageSource = (file: Attachment) => file.url || (file.rawFile && imageUrls.get(file.rawFile))

// 图片预览逻辑
const { handlePreview, renderPreview, snapshotFiles } = useImagePreview(
  fileList,
  emit,
  getImageSource,
  (file) => attachmentKeys.get(toRaw(file)),
  () => itemsRevision,
)

onMounted(() => {
  if (
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function' ||
    typeof URL.revokeObjectURL !== 'function'
  )
    return

  watch(
    [fileList, snapshotFiles],
    ([files, snapshot]) => {
      const images = new Set<File>()
      for (const file of [...files, ...snapshot]) {
        if (file.fileType !== 'image' || file.url || !file.rawFile) continue
        images.add(file.rawFile)
        if (!imageUrls.has(file.rawFile)) imageUrls.set(file.rawFile, URL.createObjectURL(file.rawFile))
      }

      for (const [file, url] of imageUrls) {
        if (images.has(file)) continue
        URL.revokeObjectURL(url)
        imageUrls.delete(file)
      }
    },
    { deep: true, immediate: true },
  )
})

function handlePreviewAction(event: MouseEvent, file: Attachment, action: ActionButton) {
  // The handler can synchronously unmount the originating FileCard.
  handlePreview(event, file, action)
}

// 移除文件
function handleRemove(file: Attachment) {
  if (props.disabled) return

  const index = fileList.value.indexOf(file)
  if (index !== -1) {
    const key = attachmentKeys.get(toRaw(file))
    if (key) removedKeys.add(key)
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
  for (const url of imageUrls.values()) URL.revokeObjectURL(url)
})

// 监听props.items变化
watch(
  () => props.items,
  () => {
    itemsRevision++
    removedKeys.clear()
  },
  { deep: true, flush: 'sync' },
)

watch(
  [() => props.items, () => props.fileMatchers],
  ([newItems, matchers]) => {
    const items = newItems || []
    const remaining = [...previousItems]
    const keys: (symbol | undefined)[] = []
    const matchItems = (matches: (item: Attachment, previous: (typeof previousItems)[number]) => boolean) => {
      items.forEach((item, index) => {
        if (keys[index]) return
        const match = remaining.findIndex((previous) => matches(item, previous))
        if (match !== -1) keys[index] = remaining.splice(match, 1)[0].key
      })
    }
    const sameSource = (item: Attachment, other: Pick<Attachment, 'rawFile' | 'url'>) =>
      item.rawFile === other.rawFile && item.url === other.url

    // 先为整个列表保留明确身份，防止新增的同源项抢占原项。
    matchItems((item, previous) => Boolean(item.id) && previous.id === item.id)
    matchItems((item, previous) => previous.item === toRaw(item))
    if (remaining.some((previous) => !previous.id) && items.some((_, index) => !keys[index])) {
      const countSourceNames = (list: Pick<Attachment, 'rawFile' | 'url' | 'name'>[]) => {
        const counts = new Map<File | undefined, Map<string | undefined, Map<string | undefined, number>>>()
        for (const item of list) {
          let urls = counts.get(item.rawFile)
          if (!urls) counts.set(item.rawFile, (urls = new Map()))
          let names = urls.get(item.url)
          if (!names) urls.set(item.url, (names = new Map()))
          names.set(item.name, (names.get(item.name) || 0) + 1)
        }
        return counts
      }
      const currentSourceNames = countSourceNames(items)
      const previousSourceNames = countSourceNames(previousItems)
      matchItems(
        (item, previous) =>
          !previous.id &&
          Boolean(item.rawFile || item.url) &&
          sameSource(item, previous) &&
          previous.name === item.name &&
          currentSourceNames.get(item.rawFile)?.get(item.url)?.get(item.name) === 1 &&
          previousSourceNames.get(item.rawFile)?.get(item.url)?.get(item.name) === 1,
      )
    }
    // 按完整列表判断唯一性，避免把移除的同源附件当作改名。
    if (remaining.some((previous) => !previous.id) && items.some((_, index) => !keys[index])) {
      const countSources = (list: Pick<Attachment, 'rawFile' | 'url'>[]) => {
        const counts = new Map<File | undefined, Map<string | undefined, number>>()
        for (const item of list) {
          let urls = counts.get(item.rawFile)
          if (!urls) counts.set(item.rawFile, (urls = new Map()))
          urls.set(item.url, (urls.get(item.url) || 0) + 1)
        }
        return counts
      }
      const currentCounts = countSources(items)
      const previousCounts = countSources(previousItems)
      matchItems(
        (item, previous) =>
          !previous.id &&
          Boolean(item.rawFile || item.url) &&
          currentCounts.get(item.rawFile)?.get(item.url) === 1 &&
          previousCounts.get(item.rawFile)?.get(item.url) === 1 &&
          sameSource(item, previous),
      )
    }
    previousItems = items.map((item, index) => ({
      item: toRaw(item),
      id: item.id,
      rawFile: item.rawFile,
      url: item.url,
      name: item.name,
      key: keys[index] ?? Symbol(),
    }))
    const normalized = normalizeAttachments(items, matchers)
    let normalizedIndex = 0
    fileList.value = previousItems.flatMap(({ key }, index) => {
      if (!items[index].rawFile && !items[index].url) return []
      const { id, name, url, rawFile, status, message, fileType, size } = normalized[normalizedIndex++]
      if (removedKeys.has(key)) return []
      // Keep the legacy Vue payload shape for events and Sender registration.
      const fields = { id, name, status, message, fileType, size }
      const file: Attachment = rawFile ? { ...fields, rawFile, url } : { ...fields, url: url! }
      attachmentKeys.set(file, key)
      return [file]
    })
  },
  { deep: true, immediate: true },
)
</script>

<template>
  <div class="tr-attachments tr-attachments--keyboard">
    <div v-if="fileList.length > 0" :class="['tr-attachments__file-list', wrapClass]" @click.stop>
      <FileCard
        v-for="file in fileList"
        :key="attachmentKeys.get(toRaw(file)) ?? file.id"
        :file="file"
        :image-source="getImageSource(file)"
        :variant="actualListType"
        :file-icons="fileIcons"
        :disabled="disabled"
        :actions="actions"
        :show-status="true"
        :file-matchers="fileMatchers"
        @remove="handleRemove"
        @preview="(event, file) => handlePreview(event, file)"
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
