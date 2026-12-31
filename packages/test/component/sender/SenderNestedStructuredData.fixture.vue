<script setup lang="ts">
import { ref } from 'vue'
import { NodeSelection, Plugin } from '@tiptap/pm/state'
import { TrSender as Sender } from '@opentiny/tiny-robot'

const props = defineProps<{
  kind: 'plain' | 'mention' | 'template'
  maxLength?: number
  serializeNestedBlock?: boolean
  serializeLeafBlock?: boolean
  selectionAwareLeafBlock?: boolean
  overrideClipboardSerializer?: boolean
}>()
const sender = ref<InstanceType<typeof Sender> | null>(null)
const submitted = ref('')
const submittedText = ref('')
const modelText = ref('')
const savedText = ref('')

const nestedBlock = Sender.mention([]).extend({
  name: 'testBlockquote',
  group: 'block',
  content: 'block+',
  inline: false,
  atom: false,
  renderText: props.serializeNestedBlock ? ({ node }) => node.textContent : null,
  addNodeView: null,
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

const leafBlock = Sender.mention([]).extend({
  name: 'testTextCard',
  group: 'block',
  inline: false,
  atom: true,
  addNodeView: null,
  renderText: props.selectionAwareLeafBlock
    ? (context) => {
        const { node, pos } = context
        const { range } = context as typeof context & { range: { from: number; to: number } }
        return range.from === pos && range.to === pos + node.nodeSize ? '[[card:42]]' : 'Card title'
      }
    : () => '[card]',
  parseHTML() {
    return [{ tag: 'div[data-text-card]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', { ...HTMLAttributes, 'data-text-card': '' }]
  },
  addProseMirrorPlugins() {
    return []
  },
})

const extensions = [
  nestedBlock,
  Sender.mention([]).extend({
    name: 'testHeading',
    group: 'block',
    content: 'inline*',
    inline: false,
    atom: false,
    renderText: null,
    addNodeView: null,
    addProseMirrorPlugins: () => [],
    parseHTML: () => [{ tag: 'h2' }],
    renderHTML: () => ['h2', 0],
  }),
  ...(props.overrideClipboardSerializer
    ? [
        Sender.mention([]).extend({
          name: 'testClipboardTextSerializer',
          group: 'inline',
          inline: true,
          atom: true,
          priority: 1000,
          addProseMirrorPlugins: () => [
            new Plugin({
              props: {
                clipboardTextSerializer: () => '[已脱敏]',
              },
            }),
          ],
        }),
      ]
    : []),
  ...(props.serializeLeafBlock ? [leafBlock] : []),
  ...(props.kind === 'mention' ? [Sender.mention([])] : []),
  ...(props.kind === 'template' ? [Sender.Template.configure({ items: [] })] : []),
]

function setNestedContent() {
  sender.value?.setContent('<blockquote><p>quoted</p></blockquote><p>tail</p>')
}

function setCopyContent() {
  sender.value?.setContent('<p>head</p><blockquote><p>quoted</p></blockquote><p>tail</p>')
}

function setHeadingContent() {
  sender.value?.setContent('<p>head</p><h2>title</h2><p>tail</p>')
}

function setNestedQuoteOnly() {
  sender.value?.setContent('<blockquote><p>quoted</p></blockquote>')
}

function setNestedEmptyParagraph() {
  sender.value?.setContent('<blockquote><p></p><p>quoted</p></blockquote>')
}

function setNestedSerializedContent() {
  sender.value?.setContent('<p>head</p><blockquote><p>a</p><p>b</p></blockquote><p>tail</p>')
}

function setSerializedLeafContent() {
  sender.value?.setContent('<p>head</p><div data-text-card></div><p>tail</p>')
}

function selectLeafBlock() {
  const editor = sender.value?.editor
  if (!editor) return

  let leafPosition = -1
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'testTextCard') {
      leafPosition = pos
      return false
    }
  })
  if (leafPosition >= 0) {
    editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, leafPosition)))
  }
}

function setMentionContent() {
  sender.value?.setContent('<p>hello <span data-mention data-id="1" data-label="Ada"></span>!</p>')
}
</script>

<template>
  <div>
    <Sender
      ref="sender"
      v-model="modelText"
      mode="multiple"
      :extensions="extensions"
      :max-length="props.maxLength"
      @submit="
        (text, data) => {
          submittedText = text
          submitted = JSON.stringify(data)
        }
      "
    />
    <output data-testid="submitted-text">{{ submittedText }}</output>
    <output data-testid="submitted-data">{{ submitted }}</output>
    <output data-testid="model-text">{{ modelText }}</output>
    <output data-testid="saved-text">{{ savedText }}</output>
    <button data-testid="read" type="button" @click="savedText = sender?.getContent() ?? ''">Read</button>
    <button data-testid="set-nested-content" type="button" @click="setNestedContent">Set nested content</button>
    <button data-testid="set-copy-content" type="button" @click="setCopyContent">Set copy content</button>
    <button data-testid="set-heading-content" type="button" @click="setHeadingContent">Set heading content</button>
    <button data-testid="set-nested-quote-only" type="button" @click="setNestedQuoteOnly">Set nested quote only</button>
    <button data-testid="set-nested-empty-paragraph" type="button" @click="setNestedEmptyParagraph">
      Set nested empty paragraph
    </button>
    <button data-testid="set-nested-serialized-content" type="button" @click="setNestedSerializedContent">
      Set nested serialized content
    </button>
    <button data-testid="set-serialized-leaf-content" type="button" @click="setSerializedLeafContent">
      Set serialized leaf content
    </button>
    <button data-testid="select-leaf-block" type="button" @click="selectLeafBlock">Select leaf block</button>
    <button data-testid="set-mention-content" type="button" @click="setMentionContent">Set mention content</button>
    <button data-testid="submit" type="button" @click="sender?.submit()">Submit</button>
  </div>
</template>
