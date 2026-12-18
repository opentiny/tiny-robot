import '@opentiny/tiny-robot-styles'
import { useState } from 'react'
import { TrModelSelector } from '@opentiny/tiny-robot-react'
import { models } from './data'

export default function Demo() {
  const [model, setModel] = useState<string | null>('general-pro')

  return (
    <>
      <div className="model-selector-slots-demo">
        <TrModelSelector
          value={model}
          onValueChange={setModel}
          models={models}
          searchable
          searchPlaceholder="搜索模型"
          panelClass="model-selector-custom-panel"
          renderHeader={({ query }) => (
            <div className="model-selector-slots-demo__header">
              <strong>选择工作模型</strong>
              <small>{query ? `正在搜索：${query}` : '根据当前任务选择合适的模型'}</small>
            </div>
          )}
          renderItem={({ option, selected }) => (
            <span className="model-selector-slots-demo__item">
              <span>
                <strong>{option.label}</strong>
                <small>{option.description}</small>
              </span>
              {selected && <span className="model-selector-slots-demo__selected">当前</span>}
            </span>
          )}
          renderEmpty={({ query }) => (
            <span className="model-selector-slots-demo__empty">没有找到“{query}”，请尝试其他关键词。</span>
          )}
          renderFooter={({ option, close }) => (
            <div className="model-selector-slots-demo__footer">
              <small>已选择：{option?.label ?? '暂无'}</small>
              <button type="button" onClick={close}>
                完成
              </button>
            </div>
          )}
        />
      </div>
      <style>{`
        /* @example-styles */
      `}</style>
    </>
  )
}
