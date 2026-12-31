<script setup lang="ts">
import {
  drafts,
  draftGroups,
  guarded,
  toolResults,
  list,
  parts,
  preview,
  photo,
  illustrated,
  selectParts,
  nextBatch,
} from '../../../bubble-data'
import { defineComponent, h, ref } from 'vue'
import {
  TrBubble,
  TrBubbleList,
  TrBubbleProvider,
  BubbleRenderers,
  useBubbleEventFn,
  type BubbleContentRendererProps,
  type BubbleEvent,
  type BubbleMessage,
} from '@opentiny/tiny-robot'

const PlainBox = defineComponent({
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})
const Avatar = () => h('span', 'AI')
const visible = ref(true)
const reply = ref<BubbleMessage>({
  role: 'assistant',
  loading: true,
  reasoning_content: 'Draft analysis',
  content: 'Draft reply',
})
const custom = ref(false)
const nested = ref(true)
const QuotedText = defineComponent({
  props: ['message', 'contentIndex'],
  setup(props: BubbleContentRendererProps) {
    return () => h('blockquote', [h(BubbleRenderers.Text, props)])
  },
})
const Reminder = defineComponent({
  props: ['message', 'contentIndex'],
  setup(props: BubbleContentRendererProps) {
    const emit = useBubbleEventFn()
    return () => h('button', { onClick: () => emit({ name: 'remind', payload: props.message.id }) }, 'Remind me')
  },
})
type IndexedEvent = BubbleEvent & { messageIndex: number; contentIndex: number }
const describeEvent = ({ name, payload, messageIndex, contentIndex }: IndexedEvent) =>
  [name, payload, messageIndex, contentIndex].join(':')
const providerEvent = ref('')
const listEvent = ref('')
const answer = ref('')
const acceptState = ref(true)
const transcript = ref('Update\n'.repeat(16))
const archive = ref<InstanceType<typeof TrBubbleList>>()
async function appendAndJump() {
  const batch = await nextBatch()
  transcript.value += batch
  await archive.value?.scrollToBottom()
}
const questionState = ref<Record<string, unknown>>({})
function handleAnswer(event: BubbleEvent) {
  if (event.name === 'ask-user:submit') answer.value = (event.payload as { answers: { city: string } }).answers.city
}
const trips = ref(
  ['North', 'South'].map((heading) => ({
    id: 'temp-' + heading,
    renderKey: 'turn-' + heading,
    role: 'assistant',
    content: [{ type: 'ask_user', id: 'destination', heading, questions: [{ id: 'city', question: 'Which city?' }] }],
  })),
)
const confirmedTrip = ref('')
function confirmTrip({ name, payload, messageIndex }: IndexedEvent) {
  if (name !== 'ask-user:submit') return
  const { answers } = payload as { answers: { city: string } }
  confirmedTrip.value = trips.value[messageIndex].id + ': ' + answers.city
}
const action = ref('')
const booking = ref<BubbleMessage[]>([
  {
    role: 'assistant',
    tool_calls: [{ id: 'book', type: 'function', function: { name: 'book_room', arguments: '{}' } }],
    state: { toolCall: { book: { status: 'awaiting-approval' } } },
  },
])
function recordTool(event: BubbleEvent) {
  action.value = event.name + ':' + (event.payload as { toolCallId: string }).toolCallId
}
function returnResult() {
  booking.value[0].state = { toolCall: { book: { status: 'success', open: true } } }
  booking.value.push({ role: 'tool', tool_call_id: 'book', content: JSON.stringify({ room: 'Room 301' }) })
}
const reversed = ref(false)
const draftEvents = ref<string[]>([])
const Draft = defineComponent({
  props: ['message', 'contentIndex'],
  setup(props: BubbleContentRendererProps) {
    const emit = useBubbleEventFn()
    return () =>
      h('div', [
        h('input', { 'aria-label': props.message.name }),
        h(
          'button',
          { onClick: () => emit({ name: 'confirm', payload: props.message.name }) },
          'Confirm ' + props.message.name,
        ),
      ])
  },
})
const override = ref(true)
const pending = ref(true)
const step = ref(0)
const change = ref('')
const Save = defineComponent({
  props: ['label', 'message', 'contentIndex'],
  setup(props) {
    const emit = useBubbleEventFn()
    return () =>
      h(
        'button',
        { onClick: () => emit({ name: 'state:update', payload: { key: 'saved', value: true } }) },
        'Save ' + props.label,
      )
  },
})
</script>
<template>
  <button data-testid="bubble-host-toggle" @click="visible = !visible">
    {{ visible ? 'Close' : 'Open' }} conversation
  </button>
  <div v-if="visible" data-testid="bubble-host-content">
    <section class="demo-card">
      <button @click="reversed = true">Reorder drafts</button>
      <TrBubbleList
        data-testid="bubble-drafts"
        :messages="drafts"
        :group-strategy="(items) => draftGroups(items, reversed)"
        :role-configs="{ assistant: { fallbackContentRenderer: Draft } }"
        @bubble-event="draftEvents.push([$event.payload, $event.messageIndex].join(':'))"
      >
        <template #after="{ role, messageIndexes }"
          ><span data-testid="draft-indexes" :data-role="role">{{ messageIndexes.join(',') }}</span></template
        >
      </TrBubbleList>
      <output data-testid="draft-events">{{ draftEvents.join(',') }}</output>
    </section>
    <section class="demo-card">
      <button @click="override = false">Use default rules</button>
      <button @click="pending = false">Finish parts</button>
      <TrBubbleProvider
        :content-attributes="{ label: 'base' }"
        :error-renderer="BubbleRenderers.Error"
        :content-renderer-matches="
          override
            ? [{ find: (_, __, index) => index === 0, priority: -2, renderer: Save, attributes: { label: 'override' } }]
            : []
        "
      >
        <TrBubbleList
          data-testid="bubble-parts"
          :messages="parts(pending)"
          :group-strategy="selectParts"
          content-render-mode="split"
          @state-change="change = [$event.key, $event.value, $event.messageIndex, $event.contentIndex].join(':')"
        >
          <template #content-footer="{ contentIndex }"
            ><small data-testid="part-footer">{{ contentIndex }}</small></template
          >
        </TrBubbleList>
      </TrBubbleProvider>
      <output data-testid="part-change">{{ change }}</output>
      <button @click="step = 1">Load preview</button>
      <button @click="step = 2">Retry preview</button>
      <TrBubble data-testid="bubble-image" v-bind="preview(step)" content-render-mode="split" />
      <TrBubble v-bind="photo" data-testid="photo" />
      <TrBubble v-bind="illustrated" data-testid="illustrated">
        <template #content-footer><TrBubble v-bind="photo" data-testid="nested-photo" /></template>
      </TrBubble>
    </section>
    <section class="demo-card">
      <button
        @click="reply = { role: 'assistant', reasoning_content: 'Check availability', state: { thinking: true } }"
      >
        Start analysis
      </button>
      <button @click="reply = { ...reply, content: 'Available Tuesday', state: { thinking: false } }">
        Finish reply
      </button>
      <button @click="reply.state = { error: 'Connection interrupted' }">Report error</button>
      <TrBubbleProvider :error-renderer="BubbleRenderers.Error">
        <TrBubble data-testid="bubble-stream-reply" v-bind="reply" />
      </TrBubbleProvider>
    </section>
    <section class="demo-card">
      <TrBubbleList
        data-testid="guarded"
        :messages="guarded"
        fallback-role="internal"
        :role-configs="{ internal: { hidden: true }, assistant: { fallbackContentRenderer: Draft } }"
        @bubble-event="listEvent = String($event.messageIndex)"
      />
      <TrBubbleList data-testid="tool-results" :messages="toolResults" group-strategy="consecutive" />
      <TrBubbleList data-testid="mixed-results" :messages="toolResults" />
      <TrBubbleProvider :error-renderer="BubbleRenderers.Error">
        <TrBubble role="tool" :state="{ error: 'Lookup failed' }" />
      </TrBubbleProvider>
      <TrBubble role="tool">
        <template #content-footer><small>Lookup complete</small></template>
      </TrBubble>
      <TrBubble placement="end" content="Outer">
        <template #after>
          <TrBubble :avatar="Avatar" content="Custom" :fallback-box-renderer="PlainBox" />
        </template>
      </TrBubble>
    </section>
    <section class="demo-card">
      <button @click="custom = true">Use reminder</button>
      <button @click="nested = false">Remove override</button>
      <TrBubbleProvider :fallback-content-renderer="QuotedText">
        <TrBubble data-testid="bubble-provider-sibling" role="assistant" content="## Schedule" />
        <div data-testid="bubble-provider-local">
          <TrBubbleProvider v-if="nested" :fallback-content-renderer="custom ? Reminder : BubbleRenderers.Markdown">
            <TrBubble
              id="meeting"
              role="assistant"
              content="## Schedule"
              @bubble-event="providerEvent = describeEvent($event)"
            />
          </TrBubbleProvider>
          <TrBubble v-else role="assistant" content="## Schedule" />
        </div>
      </TrBubbleProvider>
      <output data-testid="bubble-provider-event">{{ providerEvent }}</output>
    </section>
    <section class="demo-card">
      <TrBubbleProvider
        :content-renderer-matches="[{ find: (_, item) => item.type === 'reminder', renderer: Reminder }]"
      >
        <TrBubbleList
          data-testid="bubble-list-messages"
          :messages="list"
          :role-configs="{ internal: { hidden: true }, user: { placement: 'end' } }"
          @bubble-event="listEvent = describeEvent($event)"
        >
          <template #content-footer="{ role, messageIndexes }"
            ><span data-testid="bubble-list-footer">{{ role }}:{{ messageIndexes.join(',') }}</span></template
          >
        </TrBubbleList>
      </TrBubbleProvider>
      <output data-testid="bubble-list-event">{{ listEvent }}</output>
    </section>
    <section class="demo-card">
      <TrBubble
        data-testid="bubble-question-form"
        role="assistant"
        :content="[{ type: 'ask_user', id: 'location', questions: [{ id: 'city', question: 'Which city?' }] }]"
        :state="questionState"
        @state-change="acceptState && (questionState = { ...questionState, [$event.key]: $event.value })"
        @bubble-event="handleAnswer"
      />
      <label><input type="checkbox" v-model="acceptState" /> Accept question updates</label>
      <output data-testid="bubble-question-result">{{ answer }}</output>
    </section>
    <section class="demo-card">
      <button @click="trips[1] = { ...trips[1], id: 'server-South' }">Confirm trip ID</button>
      <TrBubbleList data-testid="bubble-trips" :messages="trips" @bubble-event="confirmTrip" />
      <output data-testid="bubble-confirmed-trip">{{ confirmedTrip }}</output>
    </section>
    <section class="demo-card">
      <TrBubbleList data-testid="bubble-tools-messages" :messages="booking" @bubble-event="recordTool" />
      <output data-testid="bubble-tools-event">{{ action }}</output>
      <button @click="returnResult">Return result</button>
    </section>
    <section class="demo-card">
      <button @click="transcript += 'Next update\n'.repeat(4)">Append updates</button>
      <button @click="archive?.scrollToBottom()">Go to latest</button>
      <button @click="appendAndJump">Append and jump</button>
      <TrBubbleList
        data-testid="bubble-scroll-live"
        style="height: 140px"
        auto-scroll
        :messages="[{ role: 'assistant', content: transcript }]"
      />
      <TrBubbleList
        data-testid="bubble-scroll-archive"
        style="height: 140px"
        ref="archive"
        :auto-scroll="false"
        :messages="[{ role: 'assistant', content: transcript }]"
      />
    </section>
  </div>
</template>
