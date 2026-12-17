<script setup lang="ts">
import { ref } from 'vue'
import ActionGroup, { ActionGroupItem } from '../../../components/src/action-group'

const props = defineProps<{ dropDownShowLabelOnly?: boolean }>()
const events = ref<string[]>([])

function record(name: string) {
  events.value.push(name)
}
</script>

<template>
  <main>
    <ActionGroup :max-num="1" :drop-down-show-label-only="props.dropDownShowLabelOnly" @item-click="record">
      <ActionGroupItem name="primary" label="Primary">
        <button type="button" aria-label="Primary action">Primary</button>
      </ActionGroupItem>
      <ActionGroupItem name="overflow" label="Overflow">
        <button type="button" aria-label="Overflow action">Overflow</button>
      </ActionGroupItem>
      <ActionGroupItem name="secondary" label="Secondary">
        <button type="button" aria-label="Secondary action">Secondary</button>
      </ActionGroupItem>
      <template #moreBtn>
        <button type="button" aria-label="More actions">More</button>
      </template>
    </ActionGroup>
    <button type="button" aria-label="Outside action">Outside</button>
    <output data-testid="events">{{ events.join(',') }}</output>
  </main>
</template>
