import { Fragment, useContext, useMemo, useRef, type HTMLAttributes } from 'react'
import {
  createIndexedBubbleEmitter,
  hasBubbleMessageError,
  resolveBasicBubbleContent,
  resolveBubbleBoxRenderer,
  resolveBubbleFrames,
  type BubbleMessageGroup,
  type BubbleEvent,
} from '@opentiny/tiny-robot-core/bubble'
import { bindCopyCleanup } from '@opentiny/tiny-robot-core/dom'
import { useIsomorphicLayoutEffect } from '../hooks/useIsomorphicLayoutEffect'
import { BubbleStore, RendererContext, useBubbleStore } from './BubbleProvider'
import { createLoadingGroup, useFirstLoading } from './loading'
import { BubbleRenderers } from './renderers'
import type { BubbleMessage, BubbleProps, BubbleOptions, BubbleRoleConfig, BubbleContentProps } from './types'

type Group = BubbleMessageGroup<BubbleMessage>
type LoadingGroup = ReturnType<typeof createLoadingGroup>

function GroupLoading({ group, ...props }: BubbleContentProps & { group: LoadingGroup }) {
  return useFirstLoading(group, props.contentIndex) ? <BubbleRenderers.Loading {...props} /> : null
}

interface PartProps extends Pick<BubbleProps, 'contentResolver' | 'fallbackContentRenderer'> {
  message: BubbleMessage
  contentIndex: number
  emit: (event: BubbleEvent) => void
  loadingGroup?: LoadingGroup
}

function Content(props: PartProps) {
  const { message, contentIndex, emit, loadingGroup } = props
  const config = useContext(RendererContext)
  const store = useBubbleStore()
  const match = resolveBasicBubbleContent(message, contentIndex, {
    resolveContent: props.contentResolver,
    matches: config.content,
    attributes: config.contentAttributes,
    propFallback: props.fallbackContentRenderer,
    providerFallback: config.fallbackContentRenderer,
    defaultFallback: BubbleRenderers.Text,
  })
  if (!match) return null
  const { renderer: Renderer, attributes = {}, content } = match
  const context: BubbleContentProps = {
    message,
    contentIndex,
    emit,
    content,
    attributes,
    store,
    renderContent: (next) => <Content {...props} message={next} />,
  }
  if (loadingGroup && Renderer === BubbleRenderers.Loading) return <GroupLoading {...context} group={loadingGroup} />
  return <Renderer {...context} />
}

interface ViewProps extends BubbleRoleConfig {
  options: BubbleOptions<Group>
  rootProps?: HTMLAttributes<HTMLDivElement>
  group: Group
}

export function BubbleView({
  options,
  group,
  rootProps,
  placement = 'start',
  shape = 'corner',
  avatar,
  hidden,
  fallbackBoxRenderer,
  fallbackContentRenderer,
}: ViewProps) {
  const config = useContext(RendererContext)
  const { messages } = group
  const { contentResolver, contentRenderMode = 'single', onBubbleEvent, onStateChange } = options
  const role = group.role
  const standalone = !!rootProps
  const root = useRef<HTMLDivElement>(null)
  useIsomorphicLayoutEffect(() => {
    if (standalone && root.current) return bindCopyCleanup(root.current)
  }, [standalone])
  const frames = useMemo(
    () => resolveBubbleFrames(messages, contentRenderMode, contentResolver),
    [messages, contentRenderMode, contentResolver],
  )
  const loadingGroups = useMemo(() => {
    const groups = new Map<number, LoadingGroup>()
    for (const part of frames[0].parts) if (part.groupLoading) groups.set(part.messageIndex, createLoadingGroup())
    return groups
  }, [frames])
  const ErrorView = config.errorRenderer
  const error = (message: BubbleMessage) =>
    ErrorView && hasBubbleMessageError(message) ? <ErrorView message={message} /> : null
  const { className, style, ...attrs } = rootProps ?? {}
  return (
    <div
      {...attrs}
      className={['tr-bubble', className].filter(Boolean).join(' ')}
      ref={root}
      style={hidden || !messages.length ? { ...style, display: 'none' } : style}
      data-role={role}
      data-placement={placement}
    >
      {options.renderPrefix?.(group)}
      <div className="tr-bubble__body">
        {avatar != null && <div className="tr-bubble__avatar tr-bubble__avatar-frame">{avatar}</div>}
        <div className="tr-bubble__content">
          {frames.map(({ contentIndex, parts }) => {
            const { renderer: Box, attributes = {} } = resolveBubbleBoxRenderer(messages, contentIndex, {
              resolveContent: contentResolver,
              matches: config.box,
              attributes: config.boxAttributes,
              propFallback: fallbackBoxRenderer,
              providerFallback: config.fallbackBoxRenderer,
              defaultFallback: BubbleRenderers.Box,
            })
            return (
              <Box
                key={contentIndex ?? 'single'}
                {...group}
                contentIndex={contentIndex}
                attributes={attributes}
                placement={placement}
                shape={shape}
                loading={contentIndex !== undefined && parts[0].groupLoading}
              >
                {parts.map(({ key, message, messageIndex, indexes, split }) => (
                  <Fragment key={key}>
                    {indexes.map((index) => (
                      <Content
                        key={index}
                        message={message}
                        contentIndex={index}
                        contentResolver={contentResolver}
                        fallbackContentRenderer={fallbackContentRenderer}
                        loadingGroup={loadingGroups.get(messageIndex)}
                        emit={createIndexedBubbleEmitter(group, messageIndex, index, onBubbleEvent, onStateChange)}
                      />
                    ))}
                    {!split && error(message)}
                  </Fragment>
                ))}
                {options.renderContentFooter?.({ ...group, contentIndex })}
              </Box>
            )
          })}
          {frames[0].contentIndex !== undefined && error(messages[0])}
        </div>
        <div className="tr-bubble__after">{options.renderAfter?.(group)}</div>
      </div>
      {options.renderSuffix?.(group)}
    </div>
  )
}

export function splitViewOptions({
  contentResolver,
  contentRenderMode,
  renderPrefix,
  renderAfter,
  renderSuffix,
  renderContentFooter,
  onBubbleEvent,
  onStateChange,
  ...attrs
}: BubbleOptions<Group>) {
  return {
    options: {
      contentResolver,
      contentRenderMode,
      renderPrefix,
      renderAfter,
      renderSuffix,
      renderContentFooter,
      onBubbleEvent,
      onStateChange,
    },
    attrs,
  }
}

export function Bubble({
  message,
  avatar,
  placement,
  shape,
  hidden,
  fallbackBoxRenderer,
  fallbackContentRenderer,
  ...rest
}: BubbleProps) {
  const group = useMemo(() => ({ messages: [message], role: message.role ?? '', messageIndexes: [0] }), [message])
  const { options, attrs } = splitViewOptions(rest)
  return (
    <BubbleStore>
      <BubbleView
        group={group}
        options={options}
        rootProps={attrs}
        avatar={avatar}
        placement={placement}
        shape={shape}
        hidden={hidden}
        fallbackBoxRenderer={fallbackBoxRenderer}
        fallbackContentRenderer={fallbackContentRenderer}
      />
    </BubbleStore>
  )
}
