<script setup lang="ts">
import { TrModelSelector } from '@opentiny/tiny-robot'

defineProps<{
  kind: 'form' | 'img'
}>()
</script>

<template>
  <form v-if="kind === 'form'" name="host" data-testid="named-host-target">
    <button type="button" data-testid="named-host-outside-button">External form button</button>
  </form>
  <template v-else>
    <img name="host" data-testid="named-host-target" alt="" />
    <button type="button" data-testid="named-host-outside-button">External img button</button>
  </template>
  <TrModelSelector
    data-testid="named-host-selector"
    :models="[
      { id: 'alpha', label: 'Alpha model' },
      { id: 'beta', label: 'Beta model' },
    ]"
    default-value="alpha"
  />
</template>
