<script setup lang="ts">
import { computed } from 'vue'
import { IconCheckedSur } from '@opentiny/tiny-robot-svgs'
import { useStableId } from '../shared/composables'
import AskUserPrompt from './AskUserPrompt.vue'
import type { AskUserOptionsProps } from './index.type'

defineOptions({ name: 'TrAskUserOptions' })
const props = withDefaults(defineProps<AskUserOptionsProps>(), { mode: 'single' })
const model = defineModel<string | string[]>()
const emit = defineEmits<{ select: [value: string] }>()
const groupName = `ask-user-${useStableId()}`
const selection = computed({
  get() {
    if (props.mode === 'multiple') return Array.isArray(model.value) ? model.value : []
    return typeof model.value === 'string' ? model.value : undefined
  },
  set(value: string | string[]) {
    model.value = value
  },
})
</script>

<template>
  <div
    class="tr-bubble__ask-user-options"
    :class="`is-${mode}`"
    :role="heading ? 'group' : undefined"
    :aria-labelledby="heading ? groupName : undefined"
  >
    <AskUserPrompt v-if="heading" :id="groupName">{{ heading }}</AskUserPrompt>
    <slot name="context" />
    <component
      :is="mode === 'action' ? 'button' : 'label'"
      v-for="option in options"
      :key="option.value"
      class="tr-bubble__ask-user-option"
      v-bind="
        mode === 'action' ? { type: 'button', disabled: disabled || option.disabled, 'data-action': option.value } : {}
      "
      @click="mode === 'action' && emit('select', option.value)"
    >
      <span class="tr-bubble__ask-user-option-trigger">
        <input
          v-if="mode !== 'action'"
          :key="mode"
          v-model="selection"
          :type="mode === 'multiple' ? 'checkbox' : 'radio'"
          :name="groupName"
          :value="option.value"
          :disabled="disabled || option.disabled"
        />
        <span class="tr-bubble__ask-user-option-mark" aria-hidden="true">
          <IconCheckedSur v-if="mode === 'multiple' && Array.isArray(selection) && selection.includes(option.value)" />
        </span>
      </span>
      <span class="tr-bubble__ask-user-option-copy">
        <span class="tr-bubble__ask-user-option-label">{{ option.label }}</span>
        <span v-if="option.description" class="tr-bubble__ask-user-option-description">{{ option.description }}</span>
      </span>
    </component>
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
    color: var(--tr-text-tertiary);
    font-size: var(--tr-font-size-sm);
    word-break: break-word;
  }
}
</style>
