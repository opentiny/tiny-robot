import type { HistoryProps } from '@opentiny/tiny-robot'

type Conversation = { id: string; title: string; revision: number }
const history: HistoryProps<Conversation> = {
  data: [{ group: 'Today', items: [{ id: 'a', title: 'First', revision: 1 }] }],
  renameControlOnClickOutside: 'cancel',
}
// @ts-expect-error Flat data must preserve the caller's required fields too.
history.data = [{ id: 'a', title: 'First' }]
// @ts-expect-error Only confirm, cancel and none are supported.
history.renameControlOnClickOutside = 'submit'
