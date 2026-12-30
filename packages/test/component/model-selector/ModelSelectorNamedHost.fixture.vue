<script setup lang="ts">
import { TrModelSelector } from '@opentiny/tiny-robot'
</script>

<template>
  <form name="host" data-testid="named-host-form">
    <button type="button" data-testid="named-host-outside-button">External form button</button>
  </form>
  <img name="host" alt="" />
  <TrModelSelector
    data-testid="named-host-selector"
    :models="[
      { id: 'alpha', label: 'Alpha model' },
      { id: 'beta', label: 'Beta model' },
    ]"
    default-value="alpha"
  />
</template>
