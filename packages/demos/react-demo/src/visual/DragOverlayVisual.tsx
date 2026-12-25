import { useState } from 'react'
import { DragOverlay } from '@opentiny/tiny-robot-react'

export function DragOverlayVisual() {
  const [target, setTarget] = useState<HTMLDivElement | null>(null)
  return (
    <section className="visual-stage-box">
      <div ref={setTarget} className="visual-stage-placeholder-box">
        <span>拖拽文件到此区域上传</span>
        <DragOverlay
          isDragging
          dragTarget={target}
          overlayTitle="释放文件以上传"
          overlayDescription={['支持 PDF、Markdown、PNG（单文件 ≤ 10MB）']}
        />
      </div>
    </section>
  )
}
