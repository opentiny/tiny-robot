<script setup lang="ts">
import { computed } from 'vue'
import { formatFileSize } from '@opentiny/tiny-robot-core/attachments'
import { TinyTooltip } from '@opentiny/vue'
import { useFileType, useFileCard } from '../composables'
import type { FileCardProps } from '../index.type'
import type { FileCardInteractionEmits } from '../composables/useFileCard'
import { IconFileRemove, IconUploadLoading, IconError } from '@opentiny/tiny-robot-svgs'

const props = withDefaults(defineProps<FileCardProps & { imageSource?: string }>(), {
  variant: 'card',
  showStatus: true,
})

const emit = defineEmits<FileCardInteractionEmits>()

// 文件相关工具 & 图标
const { getIconComponent } = useFileType(props)

// 卡片交互相关
const { isImage, handlePreview, handleRemove, handleCustomAction, handleRetry } = useFileCard(props, emit)

// 获取当前文件类型对应的图标组件
const fileTypeIcon = getIconComponent()

// 判断文件状态
const isUploading = computed(() => props.file.status === 'uploading')
const isUploadSuccess = computed(() => props.file.status === 'success')
const isUploadFailed = computed(() => props.file.status === 'error')
const isIconPreviewButton = computed(() => isImage.value && isUploadSuccess.value)

// 卡片样式类
const cardClasses = computed(() => {
  const baseClass = props.variant === 'picture' ? 'tr-file-card--picture' : 'tr-file-card'
  return [
    baseClass,
    `tr-file-card--${props.file.fileType || 'other'}`,
    {
      'tr-file-card--uploading': isUploading.value,
      'tr-file-card--error': isUploadFailed.value,
      'tr-file-card--success': isUploadSuccess.value,
    },
  ]
})
</script>

<template>
  <div
    :class="cardClasses"
    :data-file-type="file.fileType || 'other'"
    @click="variant === 'picture' ? handlePreview($event) : undefined"
  >
    <!-- 关闭按钮 - 通用组件 -->
    <button
      v-if="!disabled"
      type="button"
      class="tr-file-card__close-btn"
      @click.stop="handleRemove"
      aria-label="移除文件"
    >
      <IconFileRemove />
    </button>

    <!-- 图片卡片模式 -->
    <template v-if="variant === 'picture'">
      <div class="tr-file-card__picture-container">
        <!-- 图片预览 -->
        <img :src="imageSource" :alt="file.name" class="tr-file-card__picture-img" />

        <!-- 预览遮罩 - 只有上传成功状态才显示 -->
        <component
          :is="isImage ? 'button' : 'div'"
          v-if="isUploadSuccess"
          :type="isImage ? 'button' : undefined"
          :aria-label="isImage ? `预览 ${file.name}` : undefined"
          class="tr-file-card__picture-overlay"
        >
          <span class="tr-file-card__picture-overlay-text">预览</span>
        </component>

        <!-- 状态遮罩 -->
        <div
          v-if="isUploading || isUploadFailed"
          class="tr-file-card__status-overlay tr-file-card__status-overlay--picture"
        >
          <!-- 上传中状态 添加状态提示文本 -->
          <div v-if="isUploading" class="tr-file-card__status-icon tr-file-card__status-icon--loading">
            <IconUploadLoading />
            <span v-if="file.message" class="tr-file-card__status-icon--loading-text">
              {{ file.message }}
            </span>
          </div>

          <!-- 上传失败状态 -->
          <TinyTooltip v-else-if="isUploadFailed" content="解析失败" placement="top" effect="light">
            <IconError class="tr-file-card__status-icon tr-file-card__status-icon--error" />
          </TinyTooltip>
        </div>
      </div>
    </template>

    <!-- 默认卡片模式 -->
    <template v-else>
      <div class="tr-file-card__default-container">
        <!-- 文件图标区域 -->
        <component
          :is="isIconPreviewButton ? 'button' : 'div'"
          :type="isIconPreviewButton ? 'button' : undefined"
          :tabindex="isIconPreviewButton && props.actions?.some(({ type }) => type === 'preview') ? -1 : undefined"
          :aria-label="isIconPreviewButton ? `预览 ${file.name}` : undefined"
          class="tr-file-card__icon"
          :class="{ 'tr-file-card__icon--clickable': isImage }"
          @click.stop="isImage ? handlePreview($event) : null"
        >
          <span class="tr-file-card__icon-wrapper">
            <!-- 文件类型图标 -->
            <component :is="fileTypeIcon" class="tr-file-card__file-icon" />

            <!-- 状态遮罩 -->
            <div
              v-if="isUploading || isUploadFailed"
              class="tr-file-card__status-overlay tr-file-card__status-overlay--icon"
            >
              <!-- 上传中状态 -->
              <div v-if="isUploading" class="tr-file-card__status-icon tr-file-card__status-icon--loading">
                <IconUploadLoading />
              </div>

              <!-- 上传失败状态 -->
              <IconError
                v-else-if="isUploadFailed"
                class="tr-file-card__status-icon tr-file-card__status-icon--error"
              />
            </div>
          </span>
        </component>

        <!-- 文件信息区域 -->
        <div class="tr-file-card__content">
          <div class="tr-file-card__info">
            <!-- 文件名 -->
            <div class="tr-file-card__name" :title="file.name">
              {{ file.name }}
            </div>

            <!-- 状态区域 -->
            <div v-if="showStatus" class="tr-file-card__status">
              <!-- 成功状态 -->
              <div v-if="isUploadSuccess" class="tr-file-card__status-success">
                <!-- 默认显示文件信息 -->
                <div class="tr-file-card__status-info">
                  <span class="tr-file-card__file-type">
                    {{ file.fileType?.toUpperCase() || 'FILE' }}
                  </span>
                  <span v-if="file.size" class="tr-file-card__file-size">
                    {{ formatFileSize(file.size) }}
                  </span>
                </div>

                <!-- 悬浮时显示操作按钮 -->
                <div v-if="actions" class="tr-file-card__actions">
                  <div v-for="(action, index) in actions" :key="index" class="tr-file-card__action-btn">
                    <a
                      v-if="action.type === 'download'"
                      class="tr-file-card__action-btn--download"
                      :href="file.url ?? 'javascript:void(0)'"
                      :target="file.url ? '_blank' : '_self'"
                      @click="handleCustomAction(action, $event)"
                    >
                      {{ action.label }}</a
                    >
                    <button
                      v-else
                      type="button"
                      :class="`tr-file-card__action-btn--${action.type}`"
                      @click="handleCustomAction(action, $event)"
                    >
                      {{ action.label }}
                    </button>
                  </div>
                </div>
              </div>

              <!-- 上传中状态 - 显示上传中文本 -->
              <div v-else-if="isUploading" class="tr-file-card__status-uploading">
                <span class="tr-file-card__uploading-text">上传中...</span>
              </div>

              <!-- 失败状态 - 显示上传失败和重试 -->
              <div v-else-if="isUploadFailed" class="tr-file-card__status-error">
                <span class="tr-file-card__error-text">上传失败</span>
                <button type="button" class="tr-file-card__retry-btn" @click="handleRetry">重试</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
