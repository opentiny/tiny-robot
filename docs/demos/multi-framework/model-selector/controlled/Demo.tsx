import '@opentiny/tiny-robot-styles'
import { useState } from 'react'
import { TrModelSelector } from '@opentiny/tiny-robot-react'
import { models } from './data'

export default function Demo() {
  const [model, setModel] = useState<string | null>('general-model')
  const [open, setOpen] = useState(false)

  return (
    <>
      <div className="model-selector-controlled-demo">
        <TrModelSelector value={model} onValueChange={setModel} open={open} onOpenChange={setOpen} models={models} />
        <button
          type="button"
          className="model-selector-controlled-demo__toggle"
          onClick={() => setOpen((prev) => !prev)}
        >
          {open ? '收起面板' : '展开面板'}
        </button>
        <span className="model-selector-controlled-demo__status" aria-live="polite">
          模型：{model} · 面板：{open ? '展开' : '收起'}
        </span>
      </div>
      <style>{`
        /* @example-styles */
      `}</style>
    </>
  )
}
