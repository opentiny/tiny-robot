export interface QuickAssistLocaleMessages {
  readonly [key: string]:
    | string
    | {
        readonly triggerLabel: string
        readonly inputPlaceholder: string
        readonly inputAriaLabel: string
        readonly submitLabel: string
        readonly maxLengthExceededMessage: string
        readonly maxTextLengthExceededMessage: string
        readonly suggestionsAriaLabel: string
        readonly loading: string
        readonly empty: string
        readonly error: string
      }
  readonly quickAssist: {
    readonly triggerLabel: string
    readonly inputPlaceholder: string
    readonly inputAriaLabel: string
    readonly submitLabel: string
    readonly maxLengthExceededMessage: string
    readonly maxTextLengthExceededMessage: string
    readonly suggestionsAriaLabel: string
    readonly loading: string
    readonly empty: string
    readonly error: string
  }
}

export interface QuickAssistLocalePack {
  readonly locale: string
  readonly messages: QuickAssistLocaleMessages
}

export const quickAssistZhCN: QuickAssistLocalePack = Object.freeze({
  locale: 'zh-CN',
  messages: Object.freeze({
    quickAssist: Object.freeze({
      triggerLabel: '智能帮助',
      inputPlaceholder: '告诉 AI 你想做什么',
      inputAriaLabel: '请输入问题',
      submitLabel: '发送问题',
      maxLengthExceededMessage: '字数超出限制',
      maxTextLengthExceededMessage: '划词字数超出限制',
      suggestionsAriaLabel: '推荐问题',
      loading: '正在加载推荐…',
      empty: '暂无推荐',
      error: '推荐加载失败',
    }),
  }),
})

export default quickAssistZhCN
