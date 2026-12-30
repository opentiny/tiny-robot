import { createBubbleRendererMatches } from '@opentiny/tiny-robot-core/bubble'
import { markRaw } from 'vue'
import type { BubbleBoxRendererMatch, BubbleContentRendererMatch } from '../index.type'
import AskUser from './AskUser.vue'
import Box from './Box.vue'
import Image from './Image.vue'
import Loading from './Loading.vue'
import Reasoning from './Reasoning.vue'
import Text from './Text.vue'
import ToolRole from './ToolRole.vue'
import Tools from './Tools.vue'

export const { box: defaultBoxRendererMatches, content: defaultContentRendererMatches } = createBubbleRendererMatches<
  BubbleBoxRendererMatch['renderer'],
  BubbleContentRendererMatch['renderer']
>({
  Box: markRaw(Box),
  Loading: markRaw(Loading),
  Reasoning: markRaw(Reasoning),
  Tools: markRaw(Tools),
  AskUser: markRaw(AskUser),
  Image: markRaw(Image),
  ToolRole: markRaw(ToolRole),
})

export const defaultFallbackBoxRenderer = markRaw(Box)
export const defaultFallbackContentRenderer = markRaw(Text)
