import { useEffect, useRef, useState } from 'react'
import { bubbleErrorText, bubbleImageUrl, type BubbleAttributes } from '@opentiny/tiny-robot-core/bubble'
import { IconLoading } from '@opentiny/tiny-robot-svgs/react'
import type { BubbleBoxProps, BubbleContentProps, BubbleErrorProps } from './types'

// Application fields remain available to custom components. Only presentation
// attributes belong on the DOM element of a built-in renderer.
function presentation(attributes: BubbleAttributes, base: string) {
  const props = Object.fromEntries(
    Object.entries(attributes).filter(([name]) => /^(?:data-|aria-|title$|id$|style$)/.test(name)),
  )
  return { ...props, className: [base, attributes.className ?? attributes.class].filter(Boolean).join(' ') }
}

function Box({ children, role, placement, shape, attributes, loading }: BubbleBoxProps) {
  return (
    <div
      data-box-type="box"
      {...presentation(
        attributes,
        'tr-bubble__box tr-bubble__box--default' + (loading ? ' tr-bubble__box--loading' : ''),
      )}
      data-role={role}
      data-placement={placement}
      data-shape={shape}
    >
      {children}
    </div>
  )
}
function Text({ content, attributes }: BubbleContentProps) {
  const text = content.type === 'text' ? String(content.text) : ''
  return text ? (
    <p {...presentation(attributes, 'tr-bubble__text')} data-type="text">
      {text}
    </p>
  ) : null
}
function Loading({ attributes }: BubbleContentProps) {
  return (
    <div {...presentation(attributes, 'tr-bubble__loading')} data-type="loading">
      <IconLoading />
    </div>
  )
}
function Image({ content, attributes }: BubbleContentProps) {
  const url = bubbleImageUrl(content)
  return <Preview key={url} src={url} alt={content.text} attributes={attributes} />
}
function Preview({ src, alt, attributes }: { src?: string; alt?: string; attributes: BubbleAttributes }) {
  const [pending, setPending] = useState(true)
  const image = useRef<HTMLImageElement>(null)
  const finish = () => setPending(false)
  useEffect(() => {
    // Both load and error can occur before React hydrates this element.
    if (image.current?.complete) setPending(false)
  }, [])
  return (
    <img
      ref={image}
      {...presentation(attributes, pending ? 'tr-bubble__image loading' : 'tr-bubble__image')}
      data-type="image"
      loading="lazy"
      alt={alt ?? ''}
      src={src}
      onLoad={finish}
      onError={finish}
    />
  )
}
function ErrorRenderer({ message }: BubbleErrorProps) {
  return (
    <div className="tr-bubble__error" role="alert">
      {bubbleErrorText(message.state?.error)}
    </div>
  )
}

export const BubbleRenderers = { Box, Text, Loading, Image, Error: ErrorRenderer }
