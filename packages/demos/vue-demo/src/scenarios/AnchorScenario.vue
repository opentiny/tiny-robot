<script setup lang="ts">
import { ref } from 'vue'
import { Anchor } from '@opentiny/tiny-robot'

const items = [
  { id: 'overview', label: 'Overview' },
  { id: 'details', label: 'Details' },
  { id: 'summary', label: 'Summary' },
]
const auto = new URLSearchParams(window.location.search).get('mode') === 'hover'
const options = { placeholder: 'Find a section', clearOnCollapse: true }
const container = ref<HTMLElement | null>(null)
const mounted = ref(true)
const expanded = ref(true)
const locked = ref(false)
const attempted = ref('')
const selection = ref<string[]>([])

function editSearch(event: Event, setQuery: (value: string) => void, query: string) {
  const input = event.target as HTMLInputElement
  setQuery(input.value)
  if (locked.value) input.value = query
}

function changeQuery(query: string) {
  attempted.value = query
}
</script>

<template>
  <section aria-label="Anchor sample">
    <button @click="expanded = !expanded">Toggle directory</button>
    <button @click="locked = !locked">Toggle controlled values</button>
    <button data-testid="anchor-unmount" @click="mounted = false">Unmount directory</button>
    <output data-testid="anchor-selection">{{ selection.join(',') }}</output>
    <output data-testid="anchor-query-request">{{ attempted }}</output>
    <div style="position: relative; height: 250px; max-width: 560px">
      <div ref="container" data-testid="anchor-content" style="height: 100%; overflow: auto">
        <section v-for="item in items" :key="item.id" :data-anchor-id="item.id" style="height: 250px">
          <h2>{{ item.label }}</h2>
        </section>
      </div>
      <Anchor
        v-if="mounted"
        :items="items"
        :scroll-container="container"
        :expand-trigger="auto ? 'hover' : 'manual'"
        :expanded="expanded"
        :active-id="locked ? 'overview' : undefined"
        :search-query="locked ? '' : undefined"
        :search-options="options"
        target-feedback-class="anchor-sample-feedback"
        :target-feedback-duration="30000"
        @update:search-query="changeQuery"
        @select="selection.push($event.id)"
      >
        <template #item="{ item, active, segments }">
          <span :data-testid="`anchor-row-${item.id}`" :data-active="active">
            <template v-for="(segment, index) in segments" :key="index">
              <mark v-if="segment.highlighted">{{ segment.text }}</mark>
              <template v-else>{{ segment.text }}</template>
            </template>
          </span>
        </template>
        <template #marker="{ item }"><span :data-testid="`anchor-marker-${item.id}`">•</span></template>
        <template #search="{ searchQuery, setSearchQuery, searchOptions }">
          <input
            type="search"
            :aria-label="searchOptions.placeholder"
            :value="searchQuery"
            @input="editSearch($event, setSearchQuery, searchQuery)"
          />
        </template>
        <template #empty>No sections found</template>
      </Anchor>
    </div>
  </section>
</template>
