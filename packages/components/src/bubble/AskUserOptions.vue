<script setup lang="ts" generic="Mode extends NonNullable<AskUserOptionsProps['mode']> = 'single'">
import { computed, onMounted, ref, useModel, type VNode } from 'vue'
import { IconCheckedSur } from '@opentiny/tiny-robot-svgs'
import AskUserOptionText from './AskUserOptionText.vue'
import AskUserPrompt from './AskUserPrompt.vue'
import type { AskUserOptionsProps } from './index.type'

defineOptions({ name: 'TrAskUserOptions' })
// 模板事件由 Vue 单独推断，需用同一个 Mode 约束更新事件的参数。
const props: AskUserOptionsProps = defineProps<AskUserOptionsProps & { mode?: Mode }>()
const emit = defineEmits<{
  select: [value: string]
  'update:modelValue': [value: Mode extends 'multiple' ? string[] : Mode extends 'single' ? string : never]
}>()
defineSlots<{
  context?: () => VNode[]
  default?: (props: { groupName: string | undefined }) => VNode[]
}>()
const model = useModel(props, 'modelValue')
// Vue 的 useId 只在应用内唯一，原生 radio 却在同一文档内分组。
// 挂载后再设置 name，避免独立应用之间串组和 SSR 水合时的随机值差异。
const groupName = ref<string>()
onMounted(() => {
  groupName.value = `ask-user-${crypto.getRandomValues(new Uint32Array(3)).join('-')}`
})

const multipleSelection = computed({
  get: () => (Array.isArray(model.value) ? model.value : []),
  set(value: string[]) {
    model.value = value
  },
})
</script>

<template>
  <div
    class="tr-bubble__ask-user-options"
    :class="`is-${mode ?? 'single'}`"
    :role="heading ? 'group' : undefined"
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
            @change="model = option.value"
          />
          <span class="tr-bubble__ask-user-option-mark" aria-hidden="true">
            <IconCheckedSur v-if="mode === 'multiple' && multipleSelection.includes(option.value)" />
          </span>
        </span>
        <AskUserOptionText :option="option" />
      </label>
    </template>
    <slot :group-name="groupName" />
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
