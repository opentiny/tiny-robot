import { useState } from 'react'
import { IconButton } from '@opentiny/tiny-robot-react/icon-button'
import { IconEditPen } from '@opentiny/tiny-robot-svgs/react'

export function IconButtonScenario() {
  const [editClicks, setEditClicks] = useState(0)
  const [disabledClicks, setDisabledClicks] = useState(0)
  return (
    <section className="demo-card">
      <h2>Icon buttons</h2>
      <div className="demo-row">
        <button type="button">Before icon buttons</button>
        <IconButton
          type="button"
          aria-label="Edit message"
          icon={<IconEditPen data-testid="icon-button-edit-icon" />}
          size={36}
          svgSize={18}
          onClick={() => setEditClicks((count) => count + 1)}
        />
        <IconButton
          type="button"
          aria-label="Edit locked message"
          icon={<IconEditPen />}
          disabled
          onClick={() => setDisabledClicks((count) => count + 1)}
        />
        <button type="button">After icon buttons</button>
        <IconButton
          type="button"
          aria-label="Mark message"
          icon={
            <svg
              role="img"
              style={{ width: '12px', height: '14px', fontSize: '10px' }}
              aria-label="Diamond"
              viewBox="0 0 24 24"
            >
              <path d="M12 2 22 12 12 22 2 12Z" />
            </svg>
          }
          size="2.5rem"
          svgSize="1.25rem"
          rounded
        />
      </div>
      <div className="demo-row">
        <span>
          Edit activations <output data-testid="icon-button-edit-clicks">{editClicks}</output>
        </span>
        <span>
          Locked edit activations <output data-testid="icon-button-disabled-clicks">{disabledClicks}</output>
        </span>
      </div>
    </section>
  )
}
