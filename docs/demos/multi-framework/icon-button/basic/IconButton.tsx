import { useState } from 'react'
import { IconButton } from '@opentiny/tiny-robot-react/icon-button'
import { IconEditPen } from '@opentiny/tiny-robot-svgs/react'
import '@opentiny/tiny-robot-styles/index.css'

export default function IconButtonExample() {
  const [editing, setEditing] = useState(false)

  return (
    <>
      <IconButton
        type="button"
        aria-label="编辑消息"
        aria-expanded={editing}
        icon={<IconEditPen />}
        size={36}
        svgSize={18}
        onClick={() => setEditing(!editing)}
      />
      {editing && (
        <p>
          <label>
            消息 <input defaultValue="会议改到周五" />
          </label>
        </p>
      )}
    </>
  )
}
