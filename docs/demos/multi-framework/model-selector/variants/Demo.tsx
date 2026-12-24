import '@opentiny/tiny-robot-styles'
import { TrModelSelector } from '@opentiny/tiny-robot-react'
import { models, sizes, variants } from './data'

export default function Demo() {
  return (
    <>
      <div className="model-selector-variants-demo">
        <section className="model-selector-variants-demo__group">
          <h4>尺寸</h4>
          <div className="model-selector-variants-demo__list">
            {sizes.map((size) => (
              <div key={size.value} className="model-selector-variants-demo__item">
                <span>{size.label}</span>
                <TrModelSelector models={models} defaultValue="general-model" size={size.value} />
              </div>
            ))}
          </div>
        </section>

        <section className="model-selector-variants-demo__group">
          <h4>外观</h4>
          <div className="model-selector-variants-demo__list">
            {variants.map((variant) => (
              <div key={variant.value} className="model-selector-variants-demo__item">
                <span>{variant.label}</span>
                <TrModelSelector models={models} defaultValue="general-model" variant={variant.value} />
              </div>
            ))}
          </div>
        </section>
      </div>
      <style>{`
        /* @example-styles */
      `}</style>
    </>
  )
}
