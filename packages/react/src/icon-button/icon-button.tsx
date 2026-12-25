import { forwardRef, type ComponentPropsWithoutRef, type CSSProperties, type ReactElement } from 'react'
import { DEFAULT_ICON_BUTTON_SIZE, DEFAULT_ICON_SIZE, toCssUnit } from '@opentiny/tiny-robot-core/icon-button'

export interface IconButtonProps extends Omit<ComponentPropsWithoutRef<'button'>, 'children'> {
  icon: ReactElement
  size?: number | string
  svgSize?: number | string
  rounded?: boolean
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, size = DEFAULT_ICON_BUTTON_SIZE, svgSize = DEFAULT_ICON_SIZE, rounded, className, style, ...buttonProps },
  ref,
) {
  const dimension = toCssUnit(size)
  const buttonStyle = {
    width: dimension,
    height: dimension,
    '--tr-icon-button-icon-size': toCssUnit(svgSize),
    ...style,
  } as CSSProperties

  return (
    <button
      {...buttonProps}
      ref={ref}
      className={['tr-icon-button', 'tr-icon-button--sized-icon', rounded && 'rounded', className]
        .filter(Boolean)
        .join(' ')}
      style={buttonStyle}
    >
      {icon}
    </button>
  )
})
