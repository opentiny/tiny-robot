import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react'
import {
  getBubbleMessageGroups,
  reconcileBubbleMessageGroups,
  type BubbleGroupHistory,
} from '@opentiny/tiny-robot-core/bubble'
import { bindCopyCleanup, createAutoScrollController } from '@opentiny/tiny-robot-core/dom'
import { useIsomorphicLayoutEffect } from '../hooks/useIsomorphicLayoutEffect'
import { BubbleStore } from './BubbleProvider'
import { BubbleView, splitViewOptions } from './Bubble'
import type { BubbleListProps, BubbleListHandle } from './types'

export const BubbleList = forwardRef<BubbleListHandle, BubbleListProps>(function BubbleList(props, ref) {
  const {
    messages,
    roleConfigs,
    groupStrategy,
    dividerRole,
    fallbackRole = 'assistant',
    autoScroll = false,
    className,
    ...rest
  } = props
  const { options, attrs } = splitViewOptions(rest)
  const history = useRef<BubbleGroupHistory>()
  const result = useMemo(
    () =>
      reconcileBubbleMessageGroups(
        getBubbleMessageGroups(messages, groupStrategy, dividerRole, roleConfigs, fallbackRole),
        history.current,
      ),
    [messages, groupStrategy, dividerRole, roleConfigs, fallbackRole],
  )
  useIsomorphicLayoutEffect(() => {
    history.current = result.history
  }, [result])
  const root = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const controller = useRef<ReturnType<typeof createAutoScrollController>>()
  // A manual jump can share a batch with a messages update. Wait for that
  // commit before measuring. Resize-driven scrolling needs no extra render.
  const pendingRender = useRef<Promise<void>>()
  const [commit, setCommit] = useState<{ resolve: () => void }>()
  useIsomorphicLayoutEffect(() => {
    commit?.resolve()
  }, [commit])
  const lastRole = messages.at(-1)?.role
  const previous = useRef(lastRole)
  useIsomorphicLayoutEffect(() => {
    const scroll = createAutoScrollController({
      enabled: autoScroll,
      afterRender: () => pendingRender.current ?? Promise.resolve(),
    })
    controller.current = scroll
    scroll.setElements(root.current, body.current)
    const unbind = bindCopyCleanup(root.current!)
    return () => {
      unbind()
      scroll.destroy()
      controller.current = undefined
      pendingRender.current = undefined
    }
  }, [])
  useIsomorphicLayoutEffect(() => {
    controller.current?.setEnabled(autoScroll)
    if (autoScroll && lastRole === 'user' && lastRole !== previous.current)
      void controller.current?.scrollToBottom('smooth')
    previous.current = lastRole
  }, [autoScroll, lastRole])
  useImperativeHandle(
    ref,
    () => ({
      scrollToBottom(behavior) {
        const scroll = controller.current
        if (!scroll) return Promise.resolve()
        pendingRender.current = new Promise<void>((resolve) => setCommit({ resolve }))
        return scroll.scrollToBottom(behavior)
      },
    }),
    [],
  )
  return (
    <BubbleStore>
      <div {...attrs} className={['tr-bubble-list', className].filter(Boolean).join(' ')} ref={root}>
        <div className="tr-bubble-list__content" ref={body}>
          {result.groups.map(({ key, group }) => {
            const role = group.role || fallbackRole
            return <BubbleView key={key} group={{ ...group, role }} options={options} {...roleConfigs?.[role]} />
          })}
        </div>
      </div>
    </BubbleStore>
  )
})
