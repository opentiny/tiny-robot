<script setup lang="ts">
import type { AskUserOption } from './index.type'

defineProps<{ option: AskUserOption }>()
</script>

<template>
  <span class="tr-bubble__ask-user-option-copy">
    <span class="tr-bubble__ask-user-option-label">{{ option.label }}</span>
    <span v-if="option.description" class="tr-bubble__ask-user-option-description">{{ option.description }}</span>
  </span>
</template>
