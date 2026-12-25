export interface BubbleMessageIdentity {
  id?: string
  renderKey?: string
}

export interface BubbleGroupMessage extends BubbleMessageIdentity {
  role?: string
}

export interface BubbleGroupRoleConfig {
  hidden?: boolean
}

export type BubbleMessageGroup<M extends BubbleGroupMessage = BubbleGroupMessage> = {
  role: string
  messages: M[]
  messageIndexes: number[]
  /** @deprecated Use messageIndexes instead. Custom groups may contain non-contiguous messages. */
  startIndex?: number
}

export type BubbleGroupStrategy<M extends BubbleGroupMessage> =
  'divider' | 'consecutive' | ((messages: M[], dividerRole?: string) => BubbleMessageGroup<M>[])

export interface BubbleGroupHistory {
  readonly groupKeys: ReadonlyMap<string, string>
  readonly nextKey: number
}

export interface KeyedBubbleMessageGroup<M extends BubbleGroupMessage> {
  group: BubbleMessageGroup<M>
  key: string | number
}
