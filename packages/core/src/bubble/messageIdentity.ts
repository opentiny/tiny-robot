import type {
  BubbleGroupHistory,
  BubbleGroupMessage,
  BubbleMessageGroup,
  BubbleMessageIdentity,
  KeyedBubbleMessageGroup,
} from './types'

function messageKey(message: BubbleMessageIdentity) {
  if (message.renderKey) return `render:${message.renderKey}`
  return message.id ? `id:${message.id}` : undefined
}

/** 同一个解析器只在创建它的消息范围内判断唯一性。 */
export function createBubbleMessageKeyResolver<M extends object>(messages: readonly (M & BubbleMessageIdentity)[]) {
  const unique = new Map<string, boolean>()
  for (const message of messages) {
    const key = messageKey(message)
    if (key) unique.set(key, !unique.has(key))
  }

  return (message: M & BubbleMessageIdentity) => {
    const key = messageKey(message)
    return key && unique.get(key) ? key : undefined
  }
}

/** 按保留的消息找回旧组。由列表实例在渲染提交后保存返回的 history。 */
export function reconcileBubbleMessageGroups<M extends BubbleGroupMessage>(
  groups: readonly BubbleMessageGroup<M>[],
  previous?: BubbleGroupHistory,
): { groups: KeyedBubbleMessageGroup<M>[]; history: BubbleGroupHistory } {
  const resolveKey = createBubbleMessageKeyResolver(groups.flatMap((group) => group.messages))
  const groupKeys = new Map<string, string>()
  const used = new Set<string>()
  let nextKey = previous?.nextKey ?? 0

  const keyedGroups = groups.map((group, index) => {
    const keys = group.messages.map(resolveKey).filter((key): key is string => key !== undefined)
    if (!keys.length) return { group, key: index }

    // 拆组时只有一个新组能复用旧标识。
    const retained = keys.map((id) => previous?.groupKeys.get(id)).find((key) => key !== undefined && !used.has(key))
    const key = retained ?? `group:${nextKey++}`
    used.add(key)
    for (const id of keys) groupKeys.set(id, key)
    return { group, key }
  })

  return { groups: keyedGroups, history: { groupKeys, nextKey } }
}
