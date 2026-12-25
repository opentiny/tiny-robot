import { useState } from 'react'
import { DragOverlay, useDropzone } from '@opentiny/tiny-robot-react/drag-overlay'
import '@opentiny/tiny-robot-styles'

export default function Demo() {
  const [target, setTarget] = useState<HTMLElement | null>(null)
  const [accepted, setAccepted] = useState('')
  const [rejected, setRejected] = useState('')
  const dropzone = useDropzone({
    accept: '.txt',
    onDrop: (files) => setAccepted(files.map((file) => file.name).join('、')),
    onError: ({ message }) => setRejected(message),
    onDraggingChange(dragging, element) {
      setTarget(element)
      if (dragging) {
        setAccepted('')
        setRejected('')
      }
    },
  })

  return (
    <>
      <div ref={dropzone} className="file-drop-target">
        将 .txt 文件拖到此处
      </div>
      <DragOverlay isDragging={target !== null} dragTarget={target} overlayTitle="松开以接收文件" />
      <div role="status">
        {accepted && <div>已接收 {accepted}</div>}
        {rejected && <div>{rejected}</div>}
      </div>
      <style>{`
        /* @example-styles */
      `}</style>
    </>
  )
}
