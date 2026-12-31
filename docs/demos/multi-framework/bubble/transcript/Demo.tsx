import { BubbleList, BubbleProvider, BubbleRenderers } from '@opentiny/tiny-robot-react'
import '@opentiny/tiny-robot-styles'

const messages = [
  { role: 'user', content: '请查一下周三的会议。' },
  { role: 'assistant', content: '上午有一次例会。', state: { error: '下午的日程加载失败。' } },
]

export default function Demo() {
  return (
    <BubbleProvider errorRenderer={BubbleRenderers.Error}>
      <BubbleList messages={messages} roleConfigs={{ user: { placement: 'end' } }} />
    </BubbleProvider>
  )
}
