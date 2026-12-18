import '@opentiny/tiny-robot-styles'
import { useState } from 'react'
import { TrModelSelector } from '@opentiny/tiny-robot-react'
import { IconArrowDown } from '@opentiny/tiny-robot-svgs/react'
import { models } from './data'

export default function Demo() {
  const [model, setModel] = useState<string | null>('general-model')

  return (
    <>
      <div className="model-selector-trigger-demo">
        <TrModelSelector
          value={model}
          onValueChange={setModel}
          models={models}
          renderTrigger={({ text, open }) => (
            <span className="model-selector-trigger-demo__content">
              <span className="model-selector-trigger-demo__badge" aria-hidden="true">
                AI
              </span>
              <span className="model-selector-trigger-demo__label">{text}</span>
              <IconArrowDown
                className={`model-selector-trigger-demo__arrow${open ? ' is-open' : ''}`}
                aria-hidden="true"
                focusable="false"
              />
            </span>
          )}
        />
      </div>
      <style>{`
        /* @example-styles */
      `}</style>
    </>
  )
}
