import { getBubbleContentItem } from '@opentiny/tiny-robot-core/bubble'
import { computed } from 'vue'
import { BubbleContentRendererProps, ChatMessageContent } from '../index.type'
import { useContentResolver } from './useContentResolver'

export const useMessageContent = <T extends ChatMessageContent = ChatMessageContent>(
  props: Readonly<BubbleContentRendererProps<T>>,
) => {
  const contentResolver = useContentResolver()

  const content = computed(() => getBubbleContentItem(contentResolver(props.message), props.contentIndex))

  const contentText = computed(() => {
    return content.value.type === 'text' ? String(content.value.text) : ''
  })

  return {
    content,
    contentText,
  }
}
