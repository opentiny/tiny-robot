/**
 * Template 扩展定义（统一入口）
 */

import { BaseTemplate } from '@opentiny/tiny-robot-core/sender/editor'
import type { TemplateOptions } from './types'
import { TemplateBlock } from './block/extension'
import { TemplateSelect } from './select/extension'

/**
 * Template 扩展（统一入口，包含 TemplateBlock 和 TemplateSelect）
 */
export const Template = BaseTemplate.extend<TemplateOptions>({
  addExtensions() {
    return [TemplateBlock.configure(this.options), TemplateSelect.configure(this.options)]
  },
})
