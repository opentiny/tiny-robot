import { Extension } from '@tiptap/core'
import { EXTENSION_NAMES } from '../constants'
import { BaseTemplateBlock } from './block/extension'
import { BaseTemplateSelect } from './select/extension'
import { templateCommands } from './commands'
import type { SenderTemplateOptions } from '../types'

export const BaseTemplate = Extension.create<SenderTemplateOptions>({
  name: EXTENSION_NAMES.TEMPLATE,
  addOptions() {
    return {}
  },
  addExtensions() {
    return [
      (this.options.blockExtension ?? BaseTemplateBlock).configure(this.options),
      (this.options.selectExtension ?? BaseTemplateSelect).configure(this.options),
    ]
  },
  // 添加命令（统一命令入口）
  addCommands() {
    return templateCommands
  },
})
