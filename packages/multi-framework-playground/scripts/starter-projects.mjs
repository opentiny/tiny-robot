import { createDemoUrl } from './demo-project.mjs'
import { createStarterHash } from './tinyrobot-starter.mjs'

const style = 'button { font: inherit; padding: 0.5rem 0.75rem; }\n'

export async function createStarterLinks({ workspace = false } = {}) {
  const base = 'https://playground.invalid/'
  const [vue, react, angular] = await Promise.all([
    createStarterHash(workspace),
    createDemoUrl(base, {
      framework: 'react',
      entry: 'Counter.tsx',
      files: {
        'style.css': style,
        'Counter.tsx': `import { useState } from 'react'
import './style.css'

export default function Counter() {
  const [count, setCount] = useState(0)

  return (
    <button type="button" onClick={() => setCount(count + 1)}>
      点击次数：{count}
    </button>
  )
}
`,
      },
    }),
    createDemoUrl(base, {
      framework: 'angular',
      entry: 'counter.component.ts',
      componentExport: 'Counter',
      files: {
        'style.css': style,
        'counter.component.ts': `import { Component, signal } from '@angular/core'
import './style.css'

@Component({
  selector: 'demo-counter',
  standalone: true,
  template: '<button type="button" (click)="increment()">点击次数：{{ count() }}</button>',
})
export class Counter {
  readonly count = signal(0)

  increment() {
    this.count.update((count) => count + 1)
  }
}
`,
      },
    }),
  ])
  return { vue, react: new URL(react).hash, angular: new URL(angular).hash }
}
