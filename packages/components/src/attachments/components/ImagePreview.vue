<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, onUpdated, nextTick } from 'vue'
import { IconArrowLeft, IconArrowRight, IconClose } from '@opentiny/tiny-robot-svgs'
import type { Attachment } from '../index.type'
import { getDeepActiveElement, isFocusInsideElement } from '@opentiny/tiny-robot-core/dom'

type Image = Pick<Attachment, 'id' | 'name' | 'url'>

interface ImagePreviewProps {
  images: Image[]
  trigger?: HTMLElement | null
}

const props = defineProps<ImagePreviewProps>()

const emit = defineEmits(['close'])

const currentIndex = defineModel<number>('currentIndex', { required: true })

const currentImage = computed(() => props.images[currentIndex.value])
const previewElement = ref<HTMLElement>()
const closeButton = ref<HTMLButtonElement>()
let triggerElement: HTMLElement | null = null
let focusRoot: ShadowRoot | undefined

function containFocus() {
  if (!isFocusInsideElement(previewElement.value)) closeButton.value?.focus()
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
  }
  if (event.key !== 'Tab') return
  const buttons = Array.from(previewElement.value?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') || [])
  const index = buttons.indexOf(getDeepActiveElement(previewElement.value?.ownerDocument) as HTMLButtonElement)
  const next = (index + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length
  event.preventDefault()
  buttons[next]?.focus()
}

onMounted(() => {
  triggerElement = props.trigger || (getDeepActiveElement(previewElement.value?.ownerDocument) as HTMLElement | null)
  closeButton.value?.focus()
  const root = previewElement.value?.getRootNode()
  if (root instanceof ShadowRoot) {
    focusRoot = root
    focusRoot.addEventListener('focusin', containFocus)
  }
  previewElement.value?.ownerDocument.addEventListener('focusin', containFocus)
})

onUpdated(() => {
  if (
    !isFocusInsideElement(previewElement.value) ||
    (getDeepActiveElement(previewElement.value?.ownerDocument) as HTMLButtonElement)?.disabled
  ) {
    closeButton.value?.focus()
  }
})

onBeforeUnmount(() => {
  focusRoot?.removeEventListener('focusin', containFocus)
  previewElement.value?.ownerDocument.removeEventListener('focusin', containFocus)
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
  <div
    ref="previewElement"
    class="tr-image-preview"
    role="dialog"
    aria-modal="true"
    aria-label="图片预览"
    @keydown.stop="handleKeydown"
    @click="containFocus"
    @click.self="close"
  >
    <button ref="closeButton" type="button" class="tr-image-preview__close" aria-label="关闭预览" @click="close">
      <IconClose />
    </button>

    <div class="tr-image-preview__main">
      <button
        type="button"
        aria-label="上一张"
        class="tr-image-preview__nav tr-image-preview__nav--left"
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
        aria-label="下一张"
        class="tr-image-preview__nav tr-image-preview__nav--right"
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
          :key="image.id"
          class="tr-image-preview__thumbnail"
          :class="{ 'tr-image-preview__thumbnail--active': index === currentIndex }"
          @click="selectImage(index)"
        >
          <img :src="image.url" :alt="image.name" />
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="less" scoped>
.tr-image-preview {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;

  &__main {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
  }

  &__nav {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    background-color: #898989;
    color: white;
    border: none;
    border-radius: 50%;
    width: 32px;
    height: 32px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1;

    &:disabled {
      display: none;
    }

    &--left {
      font-size: 16px;
      left: 100px;
    }

    &--right {
      font-size: 16px;
      right: 100px;
    }
  }

  &__content {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    max-width: 80%;
    max-height: 80vh;
  }

  &__image {
    max-width: 100%;
    max-height: calc(80vh - 120px); // 留出底部工具栏和缩略图空间
    object-fit: contain;
    transition: transform 0.2s ease;
  }

  &__footer {
    position: absolute;
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
  }

  &__thumbnails {
    display: flex;
    gap: 8px;
    padding: 8px;
    border-radius: 8px;
    max-width: 80vw;
    overflow-x: auto;
  }

  &__thumbnail {
    width: 60px;
    height: 60px;
    cursor: pointer;
    border-radius: 8px;
    overflow: hidden;
    transition: border-color 0.2s;
    position: relative;

    &::after {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background-color: rgba(0, 0, 0, 0.2);
      transition: background-color 0.2s;
    }

    &--active {
      background-color: transparent;

      &::after {
        background-color: transparent;
      }
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__close {
    position: absolute;
    top: 20px;
    right: 20px;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background-color: #595959;
    border: none;
    color: white;
    font-size: 15px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }
}
</style>
