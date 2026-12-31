<script setup lang="ts">
import { defineComponent, h, onBeforeUnmount, ref, watch, type PropType } from 'vue'
import { Node, type AnyExtension } from '@tiptap/vue-3'
import { TrAttachments as Attachments, TrSender as Sender, useSenderContentRegistration } from '@opentiny/tiny-robot'
import type { Attachment, AttachmentListProps, SenderSubmitExtra, StructuredData } from '@opentiny/tiny-robot'

const props = defineProps<{ tokenWith?: 'mention' | 'template'; emptyTemplate?: boolean }>()

type PayloadMode = 'empty-string' | 'string' | 'array-empty' | 'array' | 'object-empty' | 'object' | 'zero' | 'number'

const resolvePayload = (mode: PayloadMode): unknown => {
  switch (mode) {
    case 'empty-string':
      return ''
    case 'array-empty':
      return []
    case 'array':
      return ['item']
    case 'object-empty':
      return {}
    case 'object':
      return { id: 'object' }
    case 'zero':
      return 0
    case 'number':
      return 42
    case 'string':
    default:
      return 'registered'
  }
}

const RegistrationConsumer = defineComponent({
  props: {
    id: { type: String, required: true },
    source: { type: String, required: true },
    mode: { type: String as PropType<PayloadMode>, required: true },
  },
  setup(props) {
    const register = useSenderContentRegistration()
    const payload = ref(resolvePayload(props.mode))
    let unregister = register?.(props.source, payload)

    const registerSource = (source: string) => {
      unregister?.()
      unregister = register?.(source, payload)
    }

    watch(
      () => props.mode,
      (mode) => {
        payload.value = resolvePayload(mode)
      },
    )
    watch(() => props.source, registerSource)

    const unregisterNow = () => {
      unregister?.()
      unregister = undefined
    }

    onBeforeUnmount(() => unregisterNow())

    return () =>
      h('div', { 'data-testid': `registration-${props.id}` }, [
        h('button', { 'data-testid': `unregister-${props.id}`, type: 'button', onClick: unregisterNow }, 'unregister'),
      ])
  },
})

const token = Node.create({
  name: 'token',
  group: 'inline',
  inline: true,
  atom: true,
  parseHTML: () => [{ tag: 'span[data-token]' }],
  renderHTML: () => ['span', { 'data-token': '' }],
  renderText: () => '[token]',
})
const extensions: AnyExtension[] = props.tokenWith ? [token] : []
if (props.tokenWith === 'mention') extensions.push(Sender.mention([]))
if (props.tokenWith === 'template' || props.emptyTemplate) {
  extensions.push(
    Sender.Template.configure({ items: props.emptyTemplate ? ref([{ type: 'block', content: '' }]) : [] }),
  )
}
const value = ref(props.tokenWith ? '<p><span data-token></span></p>' : '')
const hasExternalContent = ref(false)
const registrationA = ref(true)
const registrationB = ref(false)
const sourceA = ref('source-a')
const sourceB = ref('source-b')
const modeA = ref<PayloadMode>('string')
const modeB = ref<PayloadMode>('string')
const attachmentsMounted = ref(true)
const attachmentItems = ref<Attachment[]>([
  {
    id: 'attachment-1',
    name: 'note.txt',
    url: 'https://example.com/note.txt',
    status: 'success',
  },
])
const submitCount = ref(0)
const lastSubmit = ref('[]')
const deferAttachmentWriteback = ref(false)
const attachmentUpdates = ref(0)
const fileMatchers = ref<AttachmentListProps['fileMatchers']>([])
const remainingFile = { url: '/summary.txt', hostMetadata: 'local' }

function showAttachmentPair() {
  deferAttachmentWriteback.value = true
  attachmentItems.value = [{ url: '/remove.txt' }, remainingFile]
}

function updateAttachmentItems(items: Attachment[]) {
  attachmentUpdates.value++
  if (!deferAttachmentWriteback.value) attachmentItems.value = items
}

const handleSubmit = (...args: [string, StructuredData?, SenderSubmitExtra?]) => {
  submitCount.value += 1
  lastSubmit.value = JSON.stringify(args.map((valueToSerialize) => valueToSerialize ?? null))
}

const removeAttachment = () => {
  attachmentItems.value = []
}
</script>

<template>
  <main>
    <div class="fixture-controls">
      <button data-testid="toggle-has-external" type="button" @click="hasExternalContent = !hasExternalContent">
        external
      </button>
      <button data-testid="toggle-registration-a" type="button" @click="registrationA = !registrationA">
        registration A
      </button>
      <button data-testid="toggle-registration-b" type="button" @click="registrationB = !registrationB">
        registration B
      </button>
      <button data-testid="set-source-b-same" type="button" @click="sourceB = sourceA">same source</button>
      <button data-testid="set-mode-a-empty" type="button" @click="modeA = 'empty-string'">A empty</button>
      <button data-testid="set-mode-a-array-empty" type="button" @click="modeA = 'array-empty'">A empty array</button>
      <button data-testid="set-mode-a-array" type="button" @click="modeA = 'array'">A array</button>
      <button data-testid="set-mode-a-object-empty" type="button" @click="modeA = 'object-empty'">
        A empty object
      </button>
      <button data-testid="set-mode-a-object" type="button" @click="modeA = 'object'">A object</button>
      <button data-testid="set-mode-a-zero" type="button" @click="modeA = 'zero'">A zero</button>
      <button data-testid="set-mode-b-number" type="button" @click="modeB = 'number'">B number</button>
      <button data-testid="toggle-attachments" type="button" @click="attachmentsMounted = !attachmentsMounted">
        attachments
      </button>
      <button data-testid="clear-attachments" type="button" @click="removeAttachment">clear attachments</button>
      <button type="button" @click="showAttachmentPair">Publish attachment pair</button>
      <button type="button" @click="fileMatchers = [{ type: 'summary', matcher: () => true }]">Change matcher</button>
    </div>
    <output data-testid="submit-count">{{ submitCount }}</output>
    <output data-testid="last-submit">{{ lastSubmit }}</output>
    <output data-testid="attachment-updates">{{ attachmentUpdates }}</output>

    <Sender
      data-testid="sender-root"
      v-model="value"
      mode="multiple"
      clearable
      :has-external-content="hasExternalContent"
      :value-format="props.tokenWith ? 'html' : 'text'"
      :extensions="extensions"
      @submit="handleSubmit"
    >
      <template #header>
        <Attachments
          v-if="attachmentsMounted"
          :items="attachmentItems"
          :file-matchers="fileMatchers"
          variant="card"
          @update:items="updateAttachmentItems"
        />
      </template>
      <template #footer>
        <RegistrationConsumer v-if="registrationA" id="a" :source="sourceA" :mode="modeA" />
        <RegistrationConsumer v-if="registrationB" id="b" :source="sourceB" :mode="modeB" />
      </template>
    </Sender>
  </main>
</template>

<style scoped>
.fixture-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
