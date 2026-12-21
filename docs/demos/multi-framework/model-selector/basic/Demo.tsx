import '@opentiny/tiny-robot-styles'
import { useState } from 'react'
import { TrModelSelector, type ReactModelSelectorOption } from '@opentiny/tiny-robot-react'
import { IconAi, IconAtom, IconThink } from '@opentiny/tiny-robot-svgs/react'

const models: readonly ReactModelSelectorOption[] = [
  { id: 'general-model', label: '通用模型', icon: IconAi },
  { id: 'reasoning-model', label: '推理模型', icon: IconThink },
  { id: 'lightweight-model', label: '轻量模型', icon: IconAtom },
]

export default function Demo() {
  const [model, setModel] = useState<string | null>('general-model')

  return (
    <>
      <div className="model-selector-basic-demo">
        <TrModelSelector value={model} onValueChange={setModel} models={models} />
        <span className="model-selector-basic-demo__status" aria-live="polite">
          当前模型：{model}
        </span>
      </div>
      <style>{`
        /* @example-styles */
      `}</style>
    </>
  )
}
