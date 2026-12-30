<script setup lang="ts">
import { useSenderContext } from '../../context'
import { useSlotScope } from '../../composables/useSlotScope'
import type { SenderSlotScope } from '../../types/slots'
import type { Editor } from '@tiptap/vue-3'
import EditorContent from '../editor-content/index.vue'
import SenderHeader from './SenderHeader.vue'
import Footer from '../footer/index.vue'
import { DefaultActionButtons, WordCounter } from '../../../sender-actions/index'

const { editor, mode, hasContent, loading, showWordLimit, maxLength } = useSenderContext()
const slotScope = useSlotScope()

defineSlots<{
  header?: () => unknown
  prefix?: () => unknown
  'input-prefix'?: () => unknown
  content?: (props: { editor: Editor | undefined }) => unknown
  'actions-inline'?: (scope: SenderSlotScope) => unknown
  footer?: (scope: SenderSlotScope) => unknown
  'footer-right'?: (scope: SenderSlotScope) => unknown
}>()
</script>

<template>
  <div :class="['tr-sender-adaptive-layout', `is-${mode}`]">
    <!-- Header 插槽 -->
    <SenderHeader>
      <slot name="header" />
    </SenderHeader>

    <!-- 输入区域容器 -->
    <div class="tr-sender-container">
      <!-- 主输入区（前缀 + 内容） -->
      <div class="tr-sender-main">
        <!-- Prefix 插槽 -->
        <div v-if="$slots.prefix" class="tr-sender-prefix">
          <slot name="prefix" />
        </div>

        <!-- 编辑器内容 -->
        <div class="tr-sender-content">
          <slot name="content" :editor="editor">
            <EditorContent>
              <template v-if="$slots['input-prefix']" #input-prefix>
                <slot name="input-prefix" />
              </template>
            </EditorContent>
          </slot>
        </div>
      </div>

      <!-- 单行模式操作按钮 -->
      <div v-if="mode === 'single'" :class="['tr-sender-actions-inline', { 'has-content': hasContent || loading }]">
        <WordCounter v-if="showWordLimit && maxLength" />
        <DefaultActionButtons>
          <template v-if="$slots['actions-inline']" #prepend>
            <slot name="actions-inline" v-bind="slotScope" />
          </template>
        </DefaultActionButtons>
      </div>
    </div>

    <Footer>
      <template #footer>
        <slot name="footer" v-bind="slotScope" />
      </template>
      <template #footer-right="slotProps">
        <slot name="actions-inline" v-bind="slotProps" />
        <slot name="footer-right" v-bind="slotProps" />
      </template>
    </Footer>
  </div>
</template>

<style lang="less" scoped>
.tr-sender-adaptive-layout {
  .tr-sender-header {
    position: relative;
    padding: var(--tr-sender-header-padding);

    &::after {
      content: '';
      position: absolute;
      bottom: 0;
      left: var(--tr-sender-header-divider-inset);
      right: var(--tr-sender-header-divider-inset);
      height: 0;
      border-bottom: var(--tr-sender-header-border-bottom, none);
    }
  }

  .tr-sender-container {
    display: flex;
    align-items: center;
    min-width: 0;
  }

  .tr-sender-main {
    display: flex;
    align-items: center;
    flex: 1;
    min-width: 0;
    padding: var(--tr-sender-padding);
  }

  .tr-sender-prefix {
    flex-shrink: 0;
    padding-right: var(--tr-sender-prefix-padding-right);
  }

  .tr-sender-content {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;

    :deep(.ProseMirror) {
      width: 100%;
    }
  }

  &.is-single {
    .tr-sender-content {
      :deep(.ProseMirror) {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }
  }

  .tr-sender-actions-inline {
    display: flex;
    gap: var(--tr-sender-gap);
    align-items: center;
    flex-shrink: 0;
    padding-right: var(--tr-sender-actions-padding-right);
  }

  &.is-multiple {
    .tr-sender-container {
      display: block;
    }

    .tr-sender-main {
      align-items: flex-start;
      padding: var(--tr-sender-multi-main-padding);
    }

    .tr-sender-content {
      align-items: flex-start;
      padding-left: 0;

      :deep(.ProseMirror) {
        white-space: pre-wrap;
        word-break: break-all;
        min-height: var(--tr-sender-line-height, 26px);
      }
    }
  }
}
</style>
