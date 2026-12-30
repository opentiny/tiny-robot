import type { PromptProps, PromptsProps, PromptsEvents, PromptsSlots } from '@opentiny/tiny-robot'

const item = { label: 'Review', size: 'small', disabled: true } satisfies PromptProps
const list = { items: [item], wrap: true } satisfies PromptsProps
const slots = { footer: () => 'More' } satisfies PromptsSlots
declare const emit: PromptsEvents
declare const click: MouseEvent
emit('item-click', click, list.items[0])
// @ts-expect-error The original mouse event must precede the item.
emit('item-click', item, click)
// @ts-expect-error A prompt requires a label.
const missingLabel: PromptProps = { id: 'only' }
void slots
void missingLabel
