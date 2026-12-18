import '@opentiny/tiny-robot-styles'
import { useState } from 'react'
import { TrModelSelector, type ReactModelSelectorOption } from '@opentiny/tiny-robot-react'
import { IconAi, IconAtom, IconThink } from '@opentiny/tiny-robot-svgs/react'

const models: readonly ReactModelSelectorOption[] = [
  {
    id: 'general-pro',
    label: '通用模型 Pro',
    description: '适合问答、写作和代码生成',
    group: '通用模型',
    icon: IconAi,
  },
  {
    id: 'general-fast',
    label: '通用模型 Fast',
    description: '低延迟，适合高频交互',
    group: '通用模型',
    icon: IconAtom,
  },
  {
    id: 'reasoning-pro',
    label: '推理模型 Pro',
    description: '适合数学和复杂分析',
    group: '推理模型',
    icon: IconThink,
  },
  {
    id: 'reasoning-preview',
    label: '推理模型 Preview',
    description: '当前工作区暂不可用',
    group: '推理模型',
    disabled: true,
    icon: IconThink,
  },
]

export default function Demo() {
  const [model, setModel] = useState<string | null>('general-pro')

  return (
    <>
      <div className="model-selector-search-demo">
        <TrModelSelector
          value={model}
          onValueChange={setModel}
          models={models}
          searchable
          searchPlaceholder="搜索名称、能力或分组"
        />
      </div>
      <style>{`
        /* @example-styles */
      `}</style>
    </>
  )
}
