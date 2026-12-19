<script setup lang="ts">
import { computed, ref } from 'vue'
import { Anchor } from '@opentiny/tiny-robot'
import type { AnchorPlacement, AnchorSearchMatcher } from '@opentiny/tiny-robot'

const props = withDefaults(
  defineProps<{
    count?: number
    height?: number
    placement?: AnchorPlacement
    manual?: boolean
    search?: boolean
    reactiveMatcher?: boolean
    reuseSegments?: boolean
    activeIndex?: number
  }>(),
  { count: 22, height: 300, placement: 'right' },
)
const container = ref<HTMLElement | null>(null)
const active = ref('item-0')
const expanded = ref(false)
const selected = ref('')
const onlyFirst = ref(false)
const segments = ref([{ text: 'Original', highlighted: false }])
const buffer: typeof segments.value = []
const reuse: AnchorSearchMatcher = (item, query) => {
  buffer.length = 0
  if (query && item.id === 'item-0') buffer.push(segments.value[0])
  return buffer
}
let calls = 0
const measured = ref(0)
const meta = ref({ progress: 0 })
const filter: AnchorSearchMatcher = (item, query) => {
  calls++
  return query && item.label.toLowerCase().includes(query.toLowerCase()) && (!onlyFirst.value || item.id === 'item-0')
    ? [{ text: item.label, highlighted: false }]
    : false
}
const items = computed(() =>
  Array.from({ length: props.count }, (_, index) => ({
    meta: meta.value,
    id: `item-${index}`,
    label: `Question ${index + 1}: 发布检查内容、验证记录与回退方案`,
  })),
)
</script>

<template>
  <main>
    <button data-testid="toggle" @click="expanded = !expanded">Toggle</button>
    <button v-if="reuseSegments" @click="segments[0].text = 'Updated'">Update segment</button>
    <template v-if="reactiveMatcher">
      <button @click="meta.progress++">Change metadata</button>
      <button @click="measured = calls">Read count</button>
      <output data-testid="calls">{{ measured }}</output>
    </template>
    <button v-if="reactiveMatcher" @click="onlyFirst = !onlyFirst">Limit match to first item</button>
    <button data-testid="activate-last" @click="active = `item-${count - 1}`">Activate last</button>
    <output data-testid="selected">{{ selected }}</output>
    <div data-testid="frame" class="anchor-frame" :style="{ height: `${height}px` }">
      <div ref="container" data-testid="messages" class="anchor-messages">
        <section v-for="item in items" :id="item.id" :key="item.id" :data-anchor-id="item.id" class="target">
          {{ item.label }}
        </section>
      </div>
      <Anchor
        :items="items"
        :scroll-container="container"
        :active-id="activeIndex === undefined ? active : `item-${activeIndex}`"
        :placement="placement"
        :expand-trigger="manual ? 'manual' : 'hover'"
        :expanded="expanded"
        :search-options="
          reuseSegments ? { matcher: reuse } : reactiveMatcher ? { matcher: filter } : search ? {} : undefined
        "
        @select="selected = $event.id"
      />
    </div>
  </main>
</template>

<style scoped>
.anchor-frame {
  position: relative;
  width: 600px;
  overflow: hidden;
}
.anchor-messages {
  height: 100%;
  overflow: auto;
}
.target {
  height: 180px;
}
</style>
