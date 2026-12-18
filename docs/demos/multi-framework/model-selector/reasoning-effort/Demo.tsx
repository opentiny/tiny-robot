import '@opentiny/tiny-robot-styles'
import { useState } from 'react'
import {
  TrModelSelector,
  type ModelSelectorFeatureValues,
  type ModelSelectorSnapshot,
} from '@opentiny/tiny-robot-react'
import { initialFeatureValues, models } from './data'

export default function Demo() {
  const [featureValues, setFeatureValues] = useState<ModelSelectorFeatureValues>(initialFeatureValues)
  const [demoVersion, setDemoVersion] = useState(0)

  function handleChange(current: ModelSelectorSnapshot) {
    setFeatureValues(current.featureValues)
  }

  function reset() {
    setDemoVersion((version) => version + 1)
    setFeatureValues(initialFeatureValues)
  }

  return (
    <>
      <div className="model-selector-feature-demo">
        <div className="model-selector-feature-demo__result">
          <div>当前模型的有效值 · featureValues</div>
          <pre aria-live="polite">{JSON.stringify(featureValues, null, 2)}</pre>
        </div>
        <div className="model-selector-feature-demo__actions">
          <TrModelSelector
            key={demoVersion}
            defaultValue="a"
            models={models}
            defaultFeatureValues={initialFeatureValues}
            closeOnSelect={false}
            onChange={handleChange}
          />
          <button type="button" className="model-selector-feature-demo__reset" onClick={reset}>
            重置示例
          </button>
        </div>
      </div>
      <style>{`
        /* @example-styles */
      `}</style>
    </>
  )
}
