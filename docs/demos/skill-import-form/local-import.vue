<script setup lang="ts">
import { computed, ref } from 'vue'
import { TrSkillExtensionDetail, TrSkillImportForm } from '@opentiny/tiny-robot'
import type { SkillDefinition } from '@opentiny/tiny-robot'

const formKey = ref(0)
const imported = ref<SkillDefinition>()
const cancelled = ref(false)
const statusMessage = computed(() => {
  if (!imported.value) return cancelled.value ? '应用收到取消意图' : '请选择包含 SKILL.md 的文件夹'

  const hasStyleGuide = imported.value.resources?.some((resource) => resource.path === 'references/style.md')
  const files = hasStyleGuide ? 'SKILL.md 和 references/style.md' : 'SKILL.md'
  return `应用收到 ${imported.value.name}，请在下方文件树打开 ${files}`
})

const handleSubmit = (definition: SkillDefinition) => {
  imported.value = definition
  cancelled.value = false
}

const reset = () => {
  imported.value = undefined
  cancelled.value = false
  formKey.value += 1
}
</script>

<template>
  <section>
    <div class="demo-aux-controls">
      <button type="button" class="demo-aux-control" @click="reset">重置示例</button>
    </div>
    <p class="local-import-hint">
      准备 <code>example-skill/SKILL.md</code> 和 <code>example-skill/references/style.md</code>，选择或拖入
      <code>example-skill</code>，校验成功后点击“确定”。
    </p>
    <tr-skill-import-form :key="formKey" source="local" @submit="handleSubmit" @cancel="cancelled = true" />
    <p aria-live="polite">{{ statusMessage }}</p>
    <TrSkillExtensionDetail v-if="imported" :definition="imported" />
  </section>
</template>

<style scoped>
.local-import-hint {
  margin: 0 0 12px;
}
</style>
