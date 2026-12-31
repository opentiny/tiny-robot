import type { BubbleGroupMessage, BubbleGroupRoleConfig, BubbleGroupStrategy, BubbleMessageGroup } from './types'

export function getBubbleMessageGroups<M extends object>(
  messages: (M & BubbleGroupMessage)[],
  groupStrategy: BubbleGroupStrategy<M & BubbleGroupMessage> = 'divider',
  dividerRole = 'user',
  roleConfigs?: Record<string, BubbleGroupRoleConfig>,
  fallbackRole = 'assistant',
): BubbleMessageGroup<M & BubbleGroupMessage>[] {
  if (!messages.length) return []
  if (typeof groupStrategy === 'function') return groupStrategy(messages, dividerRole)

  const groups: BubbleMessageGroup<M & BubbleGroupMessage>[] = []
  let previousHidden = false
  for (const [index, message] of messages.entries()) {
    const role = message.role || ''
    const hidden = Boolean(roleConfigs?.[role || fallbackRole]?.hidden)
    const last = groups[groups.length - 1]
    const append =
      last &&
      previousHidden === hidden &&
      (groupStrategy === 'consecutive'
        ? hidden || last.role === role
        : message.role !== dividerRole && last.role !== dividerRole)

    if (append) {
      last.messages.push(message)
      last.messageIndexes.push(index)
    } else {
      groups.push({ role, messages: [message], messageIndexes: [index] })
    }
    previousHidden = hidden
  }
  return groups
}

export function resolveBubbleMessageIndex(
  group: Pick<BubbleMessageGroup, 'messageIndexes'>,
  localIndex: number,
): number | undefined {
  return group.messageIndexes[localIndex]
}
