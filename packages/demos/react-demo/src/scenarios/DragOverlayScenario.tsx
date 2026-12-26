import { useRef, useState } from 'react'
import { DragOverlay, useDropzone } from '@opentiny/tiny-robot-react/drag-overlay'

export function DragOverlayScenario() {
  const [disabled, setDisabled] = useState(() => new URLSearchParams(location.search).get('disabled') === 'true')
  const [instance, setInstance] = useState(1)
  const [bound, setBound] = useState(true)
  const [showAlternate, setShowAlternate] = useState(true)
  const [dragging, setDragging] = useState(false)
  const [target, setTarget] = useState<HTMLElement | null>(null)
  const [calls, setCalls] = useState<unknown[][]>([])
  const alternate = useRef<HTMLDivElement>(null)

  function record(...args: unknown[]) {
    setCalls((previous) => [...previous, [instance, ...args]])
  }

  const dropzone = useDropzone<HTMLDivElement>({
    accept: '.txt',
    maxSize: 4,
    maxFiles: 3,
    disabled,
    onDraggingChange(value, element) {
      record('dragging', value, element?.dataset.testid ?? null)
      setDragging(value)
      setTarget(element)
    },
    onError: ({ code, files }) =>
      record(
        'error',
        code,
        files.map(({ name }) => name),
      ),
    onDrop: (files) =>
      record(
        'drop',
        files.map(({ name }) => name),
      ),
  })

  return (
    <section aria-label="File drag and drop" className="demo-card">
      <div className="demo-row">
        <button type="button" aria-pressed={disabled} onClick={() => setDisabled(!disabled)}>
          Disable dropzone
        </button>
        <button type="button" onClick={() => setTarget(alternate.current)}>
          Switch overlay target
        </button>
        <button
          type="button"
          onClick={() => {
            setShowAlternate(false)
            setTarget(null)
          }}
        >
          Remove alternate target
        </button>
        {bound ? (
          <button type="button" onClick={() => setBound(false)}>
            Unmount dropzone
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setInstance(instance + 1)
              setBound(true)
            }}
          >
            Mount next dropzone
          </button>
        )}
      </div>
      {bound && (
        <div key={instance} data-testid="dropzone-instance">
          <div style={{ width: 380, height: 230, overflow: 'auto' }} data-testid="drop-scroll-host">
            <div style={{ height: 540, paddingTop: 48 }}>
              <div
                ref={dropzone}
                style={{ width: 290, height: 144, outline: '1px dashed currentColor' }}
                data-testid="dropzone"
              >
                <span data-testid="drop-child">Drop files here</span>
              </div>
              {showAlternate && (
                <div
                  ref={alternate}
                  style={{ marginLeft: 32, width: 250, height: 128, outline: '1px dashed currentColor' }}
                  data-testid="alternate-target"
                >
                  Alternate target
                </div>
              )}
            </div>
          </div>
          <DragOverlay
            isDragging={dragging}
            dragTarget={target}
            data-testid="drop-overlay"
            renderOverlay={({ isDragging }) => isDragging && <span>Drop files in zone {instance}</span>}
          />
        </div>
      )}
      <output data-testid="drop-calls">{JSON.stringify(calls)}</output>
    </section>
  )
}
