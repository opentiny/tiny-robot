import { quickAssistZhCN, type QuickAssistLocaleMessages, type QuickAssistLocalePack } from './quick-assist.js'

export type VanillaLocaleMessages = QuickAssistLocaleMessages
export type VanillaLocalePack = QuickAssistLocalePack

export const zhCN: VanillaLocalePack = Object.freeze({
  locale: 'zh-CN',
  messages: Object.freeze({
    ...quickAssistZhCN.messages,
  }),
})

export { quickAssistZhCN }
export default zhCN
