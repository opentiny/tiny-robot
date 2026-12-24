import '@opentiny/tiny-robot-styles'
import { TrModelSelector, type ReactModelSelectorTriggerTextContext } from '@opentiny/tiny-robot-react'
import { models } from './data'

function renderTriggerText({ model, featureValues }: ReactModelSelectorTriggerTextContext) {
  return featureValues.search ? `${model.label} · 联网` : model.label
}

export default function Demo() {
  return (
    <>
      <div className="model-selector-trigger-text-demo">
        <TrModelSelector defaultValue="general-model" models={models} renderTriggerText={renderTriggerText} />
      </div>
      <style>{`
        /* @example-styles */
      `}</style>
    </>
  )
}
