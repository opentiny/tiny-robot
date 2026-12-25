<script setup lang="ts">
import { computed } from 'vue'
import { TinyTooltip } from '@opentiny/vue'
import { useFileType, useFileCard } from '../composables'
import type { FileType, FileCardProps } from '../index.type'
import { IconFileRemove, IconUploadLoading, IconError } from '@opentiny/tiny-robot-svgs'

const props = withDefaults(defineProps<FileCardProps & { imageSource?: string }>(), {
  variant: 'card',
  showStatus: true,
})

const emit = defineEmits(['remove', 'preview', 'action', 'retry', 'download'])

// 文件相关工具 & 图标
const { formatFileSize, getIconComponent } = useFileType({
  customIcons: props.fileIcons,
  fileMatchers: props.fileMatchers,
})

// 卡片交互相关
const { isImage, handlePreview, handleRemove, handleCustomAction, handleRetry } = useFileCard(props, emit)

// 获取当前文件类型对应的图标组件
const fileTypeIcon = computed(() => {
  return getIconComponent(props.file.fileType as FileType).value
})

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

<style lang="less" scoped>
.tr-file-card {
  // 基础样式
  &,
  &--picture {
    position: relative;
    border-radius: 8px;
    margin-right: 8px;
    margin-bottom: 8px;
    transition:
      background-color 0.3s ease,
      border-color 0.3s ease,
      box-shadow 0.3s ease;
    box-sizing: border-box;
    background: var(--tr-attachments-card-bg);
    border: 1px solid var(--tr-attachments-card-border-color);
  }

  // 默认卡片样式
  & {
    display: flex;
    align-items: center;
    width: 192px;
    height: 56px;
    padding: 8px 12px 8px 8px;

    &:hover {
      background: var(--tr-attachments-card-hover-bg);
      border-color: var(--tr-attachments-card-hover-border-color);
      box-shadow: var(--tr-attachments-card-hover-shadow);
    }
  }

  // 图片卡片样式
  &--picture {
    width: 60px;
    height: 60px;
    overflow: visible;
    cursor: pointer;
  }

  &--uploading {
    .tr-file-card__status {
      color: var(--tr-attachments-meta-color);
    }
  }

  &__close-btn,
  &__picture-overlay,
  &__icon,
  &__retry-btn,
  &__action-btn > :is(a, button) {
    &:focus-visible {
      outline: 2px solid var(--tr-color-primary);
      outline-offset: 2px;
    }
  }

  &__close-btn {
    position: absolute;
    top: -8px;
    right: -8px;
    z-index: 20;
    border: none;
    background: transparent;
    color: var(--tr-attachments-close-icon-color);
    cursor: pointer;
    border-radius: 50%;
    transition:
      opacity 0.2s ease,
      color 0.2s ease;
    opacity: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;

    &:hover {
      color: var(--tr-attachments-close-icon-hover-color);
    }

    // 悬浮时显示
    .tr-file-card:hover &,
    .tr-file-card--picture:hover &,
    .tr-file-card:has(:focus-visible) &,
    .tr-file-card--picture:has(:focus-visible) & {
      opacity: 1;
    }

    // 成功状态始终显示
    .tr-file-card--success & {
      opacity: 1;
    }
  }

  &__picture-container {
    width: 100%;
    height: 100%;
    position: relative;
    border-radius: inherit;
  }

  &__picture-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: inherit;
    transition: transform 0.3s ease;
  }

  &__picture-overlay {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    padding: 0;
    border: none;
    cursor: inherit;
    border-radius: inherit;
    background-color: var(--tr-attachments-status-overlay-bg);
    color: var(--tr-attachments-picture-overlay-color);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    font: inherit;
    font-size: 12px;
    opacity: 0;
    transition: opacity 0.3s ease;

    &-text {
      font-weight: 500;
    }

    // 只有成功状态且hover时才显示预览遮罩
    .tr-file-card--picture.tr-file-card--success:hover &,
    .tr-file-card--picture.tr-file-card--success:has(:focus-visible) & {
      opacity: 1;
    }
  }

  &__default-container {
    display: flex;
    align-items: center;
    width: 100%;
    height: 100%;
  }

  &__icon {
    flex-shrink: 0;
    width: 40px;
    height: 40px;
    margin-right: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: none;
    background: transparent;
    color: inherit;

    &-wrapper {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
    }

    &--clickable {
      cursor: pointer;
      transition: transform 0.2s;

      &:hover {
        transform: scale(1.05);
      }

      &:active {
        transform: scale(0.95);
      }
    }
  }

  &__file-icon {
    font-size: 40px;
    color: currentColor;
  }

  &__status-overlay {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    z-index: 10;

    // 卡片模式
    &--icon {
      background-color: var(--tr-attachments-status-overlay-bg);
    }

    // 图片模式
    &--picture {
      background-color: var(--tr-attachments-status-overlay-bg);
      z-index: 2;
    }
  }

  &__status-icon {
    font-size: 16px;

    &--loading {
      display: flex;
      flex-direction: column;
      align-items: center;
      color: #fff;

      &-text {
        width: 60px;
        height: 17px;
        text-align: center;
        font-size: 12px;
        color: var(--tr-attachments-loading-text-color);
      }
    }

    &--error {
      color: #fff;
    }
  }

  &__content {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  &__name {
    text-align: left;
    width: 100%; // 使用100%宽度以适应容器
    height: 18px;
    font-size: 12px;
    font-weight: 400;
    line-height: 18px;
    color: var(--tr-attachments-title-color);

    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
  }

  &__status {
    display: flex;
    align-items: center;
    width: 100%;
    font-size: 12px;
    font-weight: 400;
    line-height: 18px;
    color: var(--tr-attachments-meta-color);

    // 成功状态容器
    &-success {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      align-items: center;
      width: 100%;

      // 默认显示文件信息
      .tr-file-card__status-info {
        grid-area: 1 / 1;
        display: flex;
        align-items: center;
        gap: 10px;
      }

      // 默认隐藏操作按钮
      .tr-file-card__actions {
        grid-area: 1 / 1;
        display: flex;
        opacity: 0;
        pointer-events: none;
        align-items: center;
        gap: 12px;
      }

      // 悬浮时切换显示
      .tr-file-card:hover &,
      .tr-file-card:has(:focus-visible) & {
        .tr-file-card__status-info {
          visibility: hidden;
        }
        .tr-file-card__actions {
          opacity: 1;
          pointer-events: auto;
        }
      }
    }

    // 文件信息状态
    &-info {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    // 上传中状态
    &-uploading {
      display: flex;
      align-items: center;
      width: 100%;
    }

    // 错误状态
    &-error {
      display: flex;
      align-items: center;
      gap: 6px;
      width: 100%;
    }

    // 消息状态
    &-message {
      width: 100%;
    }
  }

  &__file-type {
    color: var(--tr-attachments-meta-color);
  }

  &__file-size {
    color: var(--tr-attachments-meta-color);
  }

  // 上传中文本
  &__uploading-text {
    color: var(--tr-attachments-meta-color);
    font-size: 12px;
  }

  // 错误文本
  &__error-text {
    color: var(--tr-attachments-error-color);
    font-size: 12px;
  }

  // 重试按钮
  &__retry-btn {
    background: transparent;
    border: none;
    color: var(--tr-attachments-retry-color);
    cursor: pointer;
    font-size: 12px;
    padding: 2px 6px;
    border-radius: 4px;
    transition: all 0.2s ease;

    &:hover {
      background-color: var(--tr-attachments-retry-hover-bg);
    }
  }

  &__action-btn {
    display: flex;
    align-items: center;

    > a,
    > button {
      height: 18px;
      padding: 0;
      border: none;
      background: transparent;
      color: var(--tr-attachments-action-color);
      cursor: pointer;
      border-radius: 4px;
      transition:
        color 0.2s ease,
        background-color 0.2s ease;
      white-space: nowrap;
      font-size: 12px;
      line-height: 18px;
      text-decoration: none;
    }

    &--preview,
    &--download {
      &:hover {
        color: var(--tr-attachments-action-hover-color);
        background-color: var(--tr-attachments-action-hover-bg);
      }
    }
  }

  // 错误重试
  &__error-retry {
    display: flex;
    gap: 8px;
    align-items: center;
    width: 100%;
  }
}
</style>
