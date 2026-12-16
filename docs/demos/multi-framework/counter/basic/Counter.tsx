import { useState } from 'react'

export default function Counter() {
  const [count, setCount] = useState(0)

  return (
    <>
      <button type="button" className="framework-counter" onClick={() => setCount((value) => value + 1)}>
        点击次数：{count}
      </button>
      <style>{`
        /* @example-styles */
      `}</style>
    </>
  )
}
