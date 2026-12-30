import type { LocalePack, SerializableLocaleMessages } from '../../i18n/types'

export interface ModelSelectorLocaleMessages extends SerializableLocaleMessages {
  readonly modelSelector: {
    readonly placeholder: string
    readonly searchPlaceholder: string
    readonly emptyText: string
  }
}

export const modelSelectorZhCN: LocalePack<ModelSelectorLocaleMessages> = Object.freeze({
  locale: 'zh-CN',
  messages: Object.freeze({
    modelSelector: Object.freeze({
      placeholder: '选择模型',
      searchPlaceholder: '搜索模型',
      emptyText: '暂无可用模型',
    }),
  }),
})

export default modelSelectorZhCN
