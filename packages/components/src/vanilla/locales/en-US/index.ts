import type { VanillaLocalePack } from '../zh-CN/index.js'
import { quickAssistEnUS } from './quick-assist.js'

export const enUS: VanillaLocalePack = Object.freeze({
  locale: 'en-US',
  messages: Object.freeze({
    ...quickAssistEnUS.messages,
  }),
})

export { quickAssistEnUS }
export default enUS
