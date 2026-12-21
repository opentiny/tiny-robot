import { useState } from 'react'
import { Anchor } from '@opentiny/tiny-robot-react/anchor'
import '@opentiny/tiny-robot-styles'
import { items } from './chapters'

export default function Demo() {
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const [selected, setSelected] = useState('')
  return (
    <>
      <output>最近选择：{selected || '暂无'}</output>
      <div className="chapter-frame">
        <div ref={setContainer} className="chapters">
          {items.map((item) => (
            <section key={item.id} data-anchor-id={item.id}>
              <strong>{item.label}</strong>
              <p>{item.text}</p>
            </section>
          ))}
        </div>
        <Anchor
          items={items}
          scrollContainer={container}
          activeOffset={0}
          expandTrigger="manual"
          expanded
          onSelect={(item) => setSelected(item.label)}
        />
      </div>
      <style>{`
        /* @example-styles */
      `}</style>
    </>
  )
}
