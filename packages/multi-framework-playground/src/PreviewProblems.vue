<script setup lang="ts">
import { shallowRef, watch } from 'vue'
import type { Problem } from './problems'

const props = defineProps<{ problems: Problem[]; files: string[] }>()
const emit = defineEmits<{ locate: [problem: Problem] }>()
const expanded = shallowRef(true)

watch(
  () => props.problems,
  () => {
    expanded.value = true
  },
)
</script>

<template>
  <section v-if="problems.length" class="problems" aria-label="预览问题">
    <button
      type="button"
      class="problems-toggle"
      :aria-expanded="expanded"
      aria-controls="preview-problems"
      @click="expanded = !expanded"
    >
      <span aria-hidden="true">{{ expanded ? '▾' : '▸' }}</span>
      问题 {{ problems.length }}
    </button>
    <div v-show="expanded" id="preview-problems" class="problem-list" role="alert">
      <ul>
        <li v-for="(problem, index) in problems" :key="index">
          <button
            v-if="problem.file && problem.line && files.includes(problem.file)"
            type="button"
            @click="emit('locate', problem)"
          >
            {{ problem.file }}:{{ problem.line }}:{{ (problem.column ?? 0) + 1 }}
          </button>
          <span v-else>{{ problem.file ?? problem.kind }}</span>
          <pre>{{ problem.text }}</pre>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.problems {
  border-block-start: 1px solid var(--line);
  background: var(--surface);
  font-size: 13px;
}
.problems-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 14px;
  border: 0;
  background: var(--canvas);
  color: var(--error);
  font: inherit;
  font-weight: 650;
  text-align: start;
  cursor: pointer;
}
.problem-list {
  max-height: min(29dvh, 220px);
  overflow: auto;
  padding: 8px 14px;
  color: var(--error);
}
.problem-list ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.problem-list li {
  padding-block: 4px;
}
.problem-list li + li {
  border-block-start: 1px solid var(--line);
}
.problem-list button {
  border: 0;
  padding: 2px 0;
  color: var(--selection-text);
  background: none;
  font: inherit;
  text-align: start;
  text-decoration: underline;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.problem-list pre {
  margin: 0;
  font:
    12px/1.5 ui-monospace,
    'SFMono-Regular',
    Consolas,
    monospace;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
