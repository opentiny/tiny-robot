<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { IconArrowLeft, IconArrowRight, IconClose } from '@opentiny/tiny-robot-svgs'
import { getDeepActiveElement, openButtonDialog } from '@opentiny/tiny-robot-core/dom'
import type { Attachment } from '../index.type'

type Image = Pick<Attachment, 'id' | 'name' | 'url'> & { key?: symbol }

interface ImagePreviewProps {
  images: Image[]
  trigger?: HTMLElement | null
}

const props = defineProps<ImagePreviewProps>()

const emit = defineEmits(['close'])

const currentIndex = defineModel<number>('currentIndex', { required: true })

const currentImage = computed(() => props.images[currentIndex.value])
const previewDialog = ref<HTMLDialogElement | null>(null)
let disposeDialog: (() => void) | undefined
let triggerElement: HTMLElement | null = null

onMounted(() => {
  if (previewDialog.value) {
    const active = getDeepActiveElement(previewDialog.value.ownerDocument)
    triggerElement = props.trigger?.isConnected ? props.trigger : active instanceof HTMLElement ? active : null
    if (props.trigger?.isConnected) props.trigger.focus()
    disposeDialog = openButtonDialog(previewDialog.value)
  }
})
onBeforeUnmount(() => {
  disposeDialog?.()
  void nextTick(() => {
    if (triggerElement?.isConnected) triggerElement.focus()
  })
})

// 切换图片
const prevImage = () => {
  if (currentIndex.value > 0) {
    currentIndex.value--
  }
}

const nextImage = () => {
  if (currentIndex.value < props.images.length - 1) {
    currentIndex.value++
  }
}

const selectImage = (index: number) => {
  currentIndex.value = index
}

// 关闭预览
function close() {
  emit('close')
}
</script>

<template>
  <dialog
    ref="previewDialog"
    class="tr-image-preview"
    aria-label="图片预览"
    @click.self="close"
    @cancel.prevent="close"
  >
    <button type="button" class="tr-image-preview__close" aria-label="关闭预览" @click="close"><IconClose /></button>

    <div class="tr-image-preview__main">
      <button
        type="button"
        class="tr-image-preview__nav tr-image-preview__nav--left"
        aria-label="上一张"
        @click.stop="prevImage"
        :disabled="currentIndex === 0"
      >
        <IconArrowLeft />
      </button>

      <div class="tr-image-preview__content">
        <img :src="currentImage?.url" :alt="currentImage?.name" class="tr-image-preview__image" />
      </div>

      <button
        type="button"
        class="tr-image-preview__nav tr-image-preview__nav--right"
        aria-label="下一张"
        @click.stop="nextImage"
        :disabled="currentIndex === images.length - 1"
      >
        <IconArrowRight />
      </button>
    </div>

    <div class="tr-image-preview__footer">
      <div class="tr-image-preview__thumbnails">
        <div
          v-for="(image, index) in images"
          :key="image.key ?? image.id"
          class="tr-image-preview__thumbnail"
          :class="{ 'tr-image-preview__thumbnail--active': index === currentIndex }"
          @click="selectImage(index)"
        >
          <img :src="image.url" :alt="image.name" />
        </div>
      </div>
    </div>
  </dialog>
</template>
