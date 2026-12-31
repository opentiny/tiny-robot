<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
import type { MentionItem } from '../types'

interface Props {
  items: MentionItem[]
  selectedIndex: number
  onHover: (index: number) => void
  command: (props: { id?: string; label: string; value?: string }) => void
}

const props = defineProps<Props>()

const listRef = ref<HTMLElement | null>(null)

watch(() => props.selectedIndex, scrollToSelected)

// 滚动到选中项
function scrollToSelected() {
  nextTick(() => {
    const selectedElement = listRef.value?.querySelector('.mention-item.is-selected')
    if (selectedElement) {
      selectedElement.scrollIntoView({
        block: 'nearest',
        behavior: 'smooth',
      })
    }
  })
}

// 选择提及项
function selectItem(index: number) {
  const item = props.items[index]
  if (item) {
    props.command({
      id: item.id,
      label: item.label,
      value: item.value,
    })
  }
}

// 鼠标悬停更新索引
const onHover = props.onHover
</script>

<template>
  <div ref="listRef" class="mention-list" data-testid="sender-mention-popup">
    <!-- 提及项列表 -->
    <button
      v-for="(item, index) in items"
      :key="item.id"
      type="button"
      :class="['mention-item', { 'is-selected': index === selectedIndex }]"
      @mousedown.prevent="selectItem(index)"
      @mouseenter="onHover(index)"
    >
      <span v-if="item.icon" class="mention-icon">{{ item.icon }}</span>
      <span class="mention-label">{{ item.label }}</span>
    </button>

    <!-- 空状态 -->
    <div v-if="items.length === 0" class="mention-empty">
      <span>未找到匹配的提及项</span>
    </div>
  </div>
</template>

<style lang="less" scoped>
.mention-list {
  background: var(--tr-sender-mention-list-bg);
  border-radius: 12px;
  box-shadow: var(--tr-sender-mention-list-shadow);
  padding: 6px;
  max-height: 320px;
  overflow-y: auto;
  max-width: 320px;

  // 滚动条样式
  &::-webkit-scrollbar {
    width: 8px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
    margin: 6px 0;
  }

  &::-webkit-scrollbar-thumb {
    background: var(--tr-sender-mention-scrollbar-thumb);
    border-radius: 4px;
    border: 2px solid transparent;
    background-clip: padding-box;

    &:hover {
      background: var(--tr-sender-mention-scrollbar-thumb-hover);
      background-clip: padding-box;
    }
  }
}

.mention-item {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s ease;
  user-select: none;

  // Button reset
  border: none;
  background: transparent;
  width: 100%;
  text-align: left;
  font-size: 14px;
  font-weight: 500;

  &:hover {
    background: var(--tr-sender-mention-item-hover-bg);
  }

  &.is-selected {
    background: var(--tr-sender-mention-item-selected-bg);
  }
}

.mention-icon {
  font-size: 22px;
  line-height: 1;
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mention-label {
  flex: 1;
  font-size: 15px;
  font-weight: 500;
  color: var(--tr-sender-mention-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 1.4;
}

.mention-empty {
  padding: 20px 12px;
  text-align: center;
  color: var(--tr-sender-mention-text-tertiary);
  font-size: 14px;
}
</style>
