<script setup lang="ts">
import { ref } from 'vue'
import ActionGroup, { ActionGroupItem } from '@opentiny/tiny-robot/dist/action-group/index.js'

const events = ref<string[]>([])
</script>

<template>
  <section class="demo-card" data-testid="action-group-scenario">
    <h2>ActionGroup</h2>
    <button type="button" data-testid="action-group-outside">Outside control</button>
    <ActionGroup :max-num="1" @item-click="events.push($event)">
      <ActionGroupItem name="primary" label="Primary">
        <button type="button">Primary</button>
      </ActionGroupItem>
      <ActionGroupItem name="overflow" label="Overflow">
        <button type="button">Overflow</button>
      </ActionGroupItem>
      <ActionGroupItem name="secondary" label="Secondary">
        <button type="button">Secondary</button>
      </ActionGroupItem>
      <template #moreBtn>
        <button type="button" aria-label="More actions">More</button>
      </template>
    </ActionGroup>
    <output data-testid="action-group-events">{{ events.join(',') }}</output>
  </section>
</template>
