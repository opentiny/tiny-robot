<script lang="ts">
// 同一页面可能有多个 Vue 应用和多份组件库。每份模块使用独立前缀，实例共享计数器。
const groupPrefix = `ask-user-${Math.random().toString(36).slice(2)}`
let nextGroupId = 0
</script>

<script setup lang="ts" generic="Mode extends NonNullable<AskUserOptionsProps['mode']> = 'single'">
import { computed, nextTick, onMounted, ref, useModel, type AriaAttributes, type VNode } from 'vue'
import { IconCheckedSur } from '@opentiny/tiny-robot-svgs'
import AskUserOptionText from './AskUserOptionText.vue'
import AskUserPrompt from './AskUserPrompt.vue'
import type { AskUserOptionsProps } from './index.type'

defineOptions({ name: 'TrAskUserOptions' })
// 模板事件由 Vue 单独推断，需用同一个 Mode 约束更新事件的参数。
// aria-* 保留为根节点的透传属性，避免编译为驼峰命名的组件属性。
const props: AskUserOptionsProps = defineProps<
  AskUserOptionsProps & { mode?: Mode } & /* @vue-ignore */ Pick<AriaAttributes, 'aria-label' | 'aria-labelledby'>
>()
const emit = defineEmits<{
  select: [value: string]
  'update:modelValue': [value: Mode extends 'multiple' ? string[] : Mode extends 'single' ? string : never]
}>()
defineSlots<{
  context?: () => VNode[]
  default?: (props: { groupName: string | undefined; disabled: boolean }) => VNode[]
}>()
const model = useModel(props, 'modelValue')
const group = ref<HTMLDivElement>()
// 挂载后再设置 name，避免 SSR 水合时服务端和客户端的组名不一致。
const groupName = ref<string>()
onMounted(() => {
  groupName.value = `${groupPrefix}-${++nextGroupId}`
})

const updateSelection = async (value: string | string[]) => {
  model.value = value
  await nextTick()

  // 浏览器先切换原生控件。父组件拒绝或改写选择时，按最终值同步整组，包括被取消的单选项。
  const accepted = model.value
  if (!group.value || accepted === value) return
  const selected = new Set(Array.isArray(accepted) ? accepted : [accepted])
  if (Array.isArray(value) && value.length === selected.size && value.every((item) => selected.has(item))) return
  group.value.querySelectorAll<HTMLInputElement>('input[type="radio"], input[type="checkbox"]').forEach((input) => {
    if (input.name === groupName.value) input.checked = selected.has(input.value)
  })
}

const multipleSelection = computed({
  get: () => (Array.isArray(model.value) ? model.value : []),
  set: updateSelection,
})
</script>

<template>
  <div
    ref="group"
    class="tr-bubble__ask-user-options"
    :class="`is-${mode ?? 'single'}`"
    role="group"
    :aria-label="heading"
  >
    <AskUserPrompt v-if="heading">{{ heading }}</AskUserPrompt>
    <slot name="context" />
    <template v-for="option in props.options" :key="option.value">
      <button
        v-if="mode === 'action'"
        type="button"
        class="tr-bubble__ask-user-option"
        :data-action="option.value"
        :disabled="disabled || option.disabled"
        @click="emit('select', option.value)"
      >
        <span class="tr-bubble__ask-user-option-trigger">
          <span class="tr-bubble__ask-user-option-mark" aria-hidden="true" />
        </span>
        <AskUserOptionText :option="option" />
      </button>
      <label v-else class="tr-bubble__ask-user-option">
        <span class="tr-bubble__ask-user-option-trigger">
          <input
            v-if="mode === 'multiple'"
            v-model="multipleSelection"
            type="checkbox"
            :name="groupName"
            :value="option.value"
            :disabled="disabled || option.disabled"
          />
          <input
            v-else
            type="radio"
            :name="groupName"
            :value="option.value"
            :checked="model === option.value"
            :disabled="disabled || option.disabled"
            @change="updateSelection(option.value)"
          />
          <span class="tr-bubble__ask-user-option-mark" aria-hidden="true">
            <IconCheckedSur v-if="mode === 'multiple' && multipleSelection.includes(option.value)" />
          </span>
        </span>
        <AskUserOptionText :option="option" />
      </label>
    </template>
    <slot :group-name="groupName" :disabled="disabled ?? false" />
  </div>
</template>

<style lang="less">
.tr-bubble__ask-user-options {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  color: var(--tr-text-primary);
  font-size: var(--tr-font-size-sm);
  line-height: 1.5;
  gap: var(--tr-spacing-sm);
  .tr-bubble__ask-user-option:focus-visible,
  .tr-bubble__ask-user-option:has(input:focus-visible) {
    outline: 2px solid var(--tr-color-primary);
    outline-offset: 1px;
  }
  button.tr-bubble__ask-user-option:enabled:hover {
    background: var(--tr-container-bg-hover);
  }
  button.tr-bubble__ask-user-option:enabled:is(:hover, :focus-visible) .tr-bubble__ask-user-option-mark {
    border-color: var(--tr-color-primary);
  }
  .tr-bubble__ask-user-option {
    display: flex;
    align-items: flex-start;
    gap: var(--tr-spacing-sm);
    min-width: 0;
    padding: var(--tr-spacing-md) var(--tr-spacing-lg);
    border: 0;
    border-radius: var(--tr-radius-md);
    background: var(--tr-container-bg-default-2);
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition:
      background-color 0.2s ease,
      border-color 0.2s ease;
  }
  .tr-bubble__ask-user-option-trigger {
    display: flex;
    align-items: flex-start;
    min-width: 0;
    gap: var(--tr-spacing-sm);
    cursor: inherit;
  }
  .tr-bubble__ask-user-option:disabled,
  .tr-bubble__ask-user-option:has(.tr-bubble__ask-user-option-trigger input:disabled) {
    cursor: not-allowed;
    opacity: 0.55;
  }

  .tr-bubble__ask-user-option-trigger input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }
  .tr-bubble__ask-user-option-mark {
    flex: 0 0 auto;
    width: 16px;
    height: 16px;
    margin-top: 2px;
    border: 1px solid var(--tr-border-color-default);
    border-radius: 50%;
  }
  &.is-multiple .tr-bubble__ask-user-option-mark {
    border-radius: var(--tr-radius-xs);
  }
  &:not(.tr-bubble__ask-user *) input:enabled:not(:checked) + .tr-bubble__ask-user-option-mark {
    border-color: var(--tr-icon-color-default);
  }
  .tr-bubble__ask-user-option:has(.tr-bubble__ask-user-option-trigger input:checked) .tr-bubble__ask-user-option-mark {
    border-color: var(--tr-color-primary);
    background: var(--tr-color-primary);
    box-shadow: inset 0 0 0 3px var(--tr-container-bg-default);
  }
  &.is-multiple
    .tr-bubble__ask-user-option:has(.tr-bubble__ask-user-option-trigger input:checked)
    .tr-bubble__ask-user-option-mark {
    border: 0;
    background: transparent;
    box-shadow: none;
  }
  &.is-multiple .tr-bubble__ask-user-option-mark svg {
    display: block;
    width: 16px;
    height: 16px;
    color: var(--tr-color-primary);
  }
  .tr-bubble__ask-user-option-copy {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .tr-bubble__ask-user-option-label {
    word-break: break-word;
  }
  .tr-bubble__ask-user-option-description {
    color: var(--tr-text-secondary);
    font-size: var(--tr-font-size-sm);
    word-break: break-word;
  }
}
</style>
