import { useState } from 'react'
import { Anchor } from '@opentiny/tiny-robot-react/anchor'
import '@opentiny/tiny-robot-styles'
import { items, options } from './chapters'

export default function Demo() {
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const [query, setQuery] = useState('')
  return (
    <>
      <button type="button" onClick={() => setQuery('')}>
        清空搜索
      </button>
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
          searchOptions={options}
          searchQuery={query}
          onSearchQueryChange={setQuery}
          emptyText="未找到章节"
        />
      </div>
      <style>{`
        /* @example-styles */
      `}</style>
    </>
  )
}
