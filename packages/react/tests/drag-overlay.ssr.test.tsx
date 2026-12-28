// @vitest-environment node
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { DragOverlay, useDropzone } from '../src'

function Probe() {
  const ref = useDropzone<HTMLDivElement>({ onDrop() {}, onError() {}, onDraggingChange() {} })
  return (
    <div ref={ref}>
      <DragOverlay isDragging overlayTitle="Drop files" />
    </div>
  )
}

it('renders the unpositioned overlay hidden without a DOM', () => {
  expect(typeof document).toBe('undefined')
  const html = renderToString(<Probe />)
  expect(html).toContain('Drop files')
  expect(html).toContain('display:none')
})
