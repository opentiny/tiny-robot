<script setup lang="ts">
import { useResizeObserver } from '@vueuse/core'
import { computed, ref, watch } from 'vue'

const props = defineProps<{ names: string[] }>()
const separator = ' · '

const viewport = ref<HTMLSpanElement>()
const nameMeasure = ref<HTMLSpanElement>()
const countMeasure = ref<HTMLSpanElement>()
const visibleCount = ref<number>()
const overflowCountWidth = ref('0px')
const fullTitle = computed(() => props.names.join(separator))
const visibleNames = computed(() => props.names.slice(0, visibleCount.value ?? props.names.length))
const hiddenCount = computed(() => props.names.length - visibleNames.value.length)

function updateVisibleNames() {
  const total = props.names.length
  if (total < 2) {
    overflowCountWidth.value = '0px'
    visibleCount.value = total
    return
  }

  const names = nameMeasure.value
  if (!viewport.value || !names || !countMeasure.value) return

  const counts = countMeasure.value.children
  overflowCountWidth.value = `${counts[total - 1].getBoundingClientRect().width}px`
  const availableWidth = viewport.value.getBoundingClientRect().width
  const nameBounds = names.getBoundingClientRect()
  if (nameBounds.width <= availableWidth) {
    visibleCount.value = total
    return
  }

  for (let count = total - 1; count > 0; count--) {
    const prefixWidth = names.children[count - 1].getBoundingClientRect().right - nameBounds.left
    const suffixWidth = counts[total - count - 1].getBoundingClientRect().width
    if (prefixWidth + suffixWidth <= availableWidth) {
      visibleCount.value = count
      return
    }
  }
  visibleCount.value = 0
}

useResizeObserver([viewport, nameMeasure, countMeasure], updateVisibleNames)
watch(() => props.names, updateVisibleNames, { deep: true, flush: 'post' })
</script>

<template>
  <span class="title" :title="fullTitle || undefined">
    <span class="title-prefix">Skill</span>
    <span v-if="fullTitle" class="accessible-names">{{ fullTitle }}</span>
    <span ref="viewport" class="title-viewport" dir="ltr" aria-hidden="true">
      <span ref="nameMeasure" class="name-measure">
        <span v-for="(name, index) in names" :key="name">{{ (index ? separator : '') + name }}</span>
      </span>
      <span v-if="names.length > 1" ref="countMeasure" class="count-measure">
        <span v-for="count in names.length" :key="count" class="more-names">+{{ count }}</span>
      </span>
      <span class="visible-title">
        <span v-if="visibleNames.length" class="names">
          <template v-for="(name, index) in visibleNames" :key="name">
            <span v-if="index" class="separator">{{ separator }}</span
            ><span>{{ name }}</span>
          </template>
        </span>
        <span v-if="hiddenCount" class="more-names">+{{ hiddenCount }}</span>
      </span>
    </span>
  </span>
</template>

<style scoped>
.title {
  display: flex;
  gap: 4px;
  /* Reserve room for the prefix and count before the summary takes the remaining width. */
  min-inline-size: calc(2.5em + v-bind(overflowCountWidth));
  white-space: nowrap;
  font-weight: 600;
}

.title-prefix,
.more-names {
  flex: none;
}

.title-viewport {
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
  overflow: clip;
}

.name-measure {
  /* Keep the full label's intrinsic width stable as names are hidden or shown. */
  display: flex;
  width: max-content;
  visibility: hidden;
  white-space: pre;
}

.count-measure,
.visible-title {
  position: absolute;
  inset-block-start: 0;
  inset-inline-start: 0;
  display: flex;
}

.count-measure {
  visibility: hidden;
}

.visible-title {
  inset-inline-end: 0;
}

.names {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: pre;
}

.separator,
.more-names {
  color: var(--tr-bubble-skill-secondary-color, var(--tr-text-secondary));
}

.names + .more-names,
.count-measure .more-names {
  padding-inline-start: 4px;
}

.accessible-names {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
</style>
