import {
  Anchor,
  TrAnchor,
  type AnchorEmits,
  type AnchorItem,
  type AnchorProps,
  type AnchorSearchMatcher,
  type AnchorSlots,
} from '@opentiny/tiny-robot'

const alias: typeof Anchor = TrAnchor
const item: AnchorItem = { id: 'message-1', label: 'Message 1', meta: { source: 'chat' } }
const matcher: AnchorSearchMatcher = (entry, query) =>
  entry.label.includes(query) && [{ text: entry.label, highlighted: true }]
const props: AnchorProps = { items: [item], searchOptions: { matcher }, placement: 'left' }
const selection: AnchorEmits['select'] = [item]
const searchSlot: AnchorSlots['search'] = ({ searchQuery, setSearchQuery }) => {
  setSearchQuery(searchQuery)
  return []
}

// @ts-expect-error Anchor only supports left and right placement.
const placement: AnchorProps['placement'] = 'center'

void [alias.install, props, selection, searchSlot, placement]
