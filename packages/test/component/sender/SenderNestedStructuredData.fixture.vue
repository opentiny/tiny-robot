<script setup lang="ts">
import { ref } from 'vue'
import { TrSender as Sender } from '@opentiny/tiny-robot'

const props = defineProps<{ kind: 'mention' | 'template' }>()
const sender = ref<InstanceType<typeof Sender> | null>(null)
const submitted = ref('')

const nestedBlock = Sender.mention([]).extend({
  name: 'testBlockquote',
  group: 'block',
  content: 'block+',
  inline: false,
  atom: false,
  parseHTML() {
    return [{ tag: 'blockquote' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['blockquote', HTMLAttributes, 0]
  },
  addProseMirrorPlugins() {
    return []
  },
})

const extensions = [
  nestedBlock,
  ...(props.kind === 'mention' ? [Sender.mention([])] : [Sender.Template.configure({ items: [] })]),
]

function setNestedContent() {
  sender.value?.setContent('<blockquote><p>quoted</p></blockquote><p>tail</p>')
}
</script>

<template>
  <div>
    <Sender
      ref="sender"
      mode="multiple"
      :extensions="extensions"
      @submit="(_text, data) => (submitted = JSON.stringify(data))"
    />
    <output data-testid="submitted-data">{{ submitted }}</output>
    <button data-testid="set-nested-content" type="button" @click="setNestedContent">Set nested content</button>
    <button data-testid="submit" type="button" @click="sender?.submit()">Submit</button>
  </div>
</template>
