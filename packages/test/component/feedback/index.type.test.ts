import type { FeedbackEvents, FeedbackProps } from '@opentiny/tiny-robot'

const props = {
  operations: [{ name: 'edit', label: 'Edit' }],
  actions: [{ name: 'copy', label: 'Copy', icon: 'copy' }],
  sources: [{ label: 'Reference', link: 'https://example.com' }],
  sourcesLinesLimit: 1,
} satisfies FeedbackProps
declare const emit: FeedbackEvents
emit('operation', props.operations[0].name)
emit('action', props.actions[0].name)
// @ts-expect-error Actions emit a name, not the configuration object.
emit('action', props.actions[0])
// @ts-expect-error Operations require a name.
emit('operation')
