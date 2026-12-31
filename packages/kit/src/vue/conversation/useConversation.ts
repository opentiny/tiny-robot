import { computed, nextTick, ref, toRaw, watch } from 'vue'
import { localStorageStrategyFactory } from '../../storage/factories'
import { ChatMessage } from '../../types'
import { UseMessageOptions, UseMessagePlugin, UseMessageReturn } from '../message/types'
import { useOwnedMessage } from '../message/useMessage'
import { Conversation, ConversationInfo, UseConversationOptions, UseConversationReturn } from './types'
import { useThrottleFn } from './useThrottleFn'
import { createDetachedScope, registerScopeDispose } from '../scope'

interface AutoSave {
  revision: number
  savedRevision: number
  stop(): void
}

type OwnedMessage = ReturnType<typeof useOwnedMessage>

export const useConversation = (
  options: UseConversationOptions,
): UseConversationReturn & { dispose(): Promise<void> } => {
  let disposed = false
  let closing: Promise<void> | undefined
  const assertActive = () => {
    if (disposed) throw new Error('Conversation scope has been disposed.')
  }
  const engineResources = new Map<
    string,
    { scope: ReturnType<typeof createDetachedScope>; lifetime: AbortController; dispose: () => void }
  >()
  const releaseEngine = (id: string) => {
    const resources = engineResources.get(id)
    if (!resources) return
    engineResources.delete(id)
    resources.scope.stop()
    resources.dispose()
    resources.lifetime.abort()
  }
  const pendingTurns = new Set<Promise<unknown>>()
  const activeTurns = new Map<string, number>()
  const trackTurn = <T>(id: string, operation: () => Promise<T>): Promise<T> => {
    assertActive()
    const pending = operation()
    activeTurns.set(id, (activeTurns.get(id) ?? 0) + 1)
    pendingTurns.add(pending)
    const done = () => {
      pendingTurns.delete(pending)
      const remaining = (activeTurns.get(id) ?? 1) - 1
      if (remaining) activeTurns.set(id, remaining)
      else activeTurns.delete(id)
    }
    void pending.then(done, done)
    return pending
  }
  // 如果没有提供存储策略，使用默认的 LocalStorage 策略
  const storage = options.storage || localStorageStrategyFactory()
  /**
   * All conversations.
   */
  const conversations = ref<ConversationInfo[]>([])

  /**
   * Runtime engines cache, only keeps active and background-running conversations.
   */
  const workingEngines = new Map<string, OwnedMessage>()

  const autoSaves = new Map<string, AutoSave>()

  /**
   * Serialize persistence per conversation so saves and deletion cannot
   * complete out of order.
   */
  const persistenceQueues = new Map<string, Promise<void>>()
  const conversationVersions = new Map<string, number>()
  const deletedConversationIds = new Set<string>()
  const autoSaveScope = createDetachedScope()
  let conversationListVersion = 0
  let requestedConversationId: string | null = null

  const getConversationVersion = (id: string): number => conversationVersions.get(id) ?? 0

  const invalidateConversation = (id: string): void => {
    conversationVersions.set(id, getConversationVersion(id) + 1)
  }

  const enqueuePersistence = (id: string, operation: () => Promise<void>): Promise<void> => {
    const previousOperation = persistenceQueues.get(id)
    const currentOperation = previousOperation ? previousOperation.catch(() => undefined).then(operation) : operation()
    persistenceQueues.set(id, currentOperation)

    const clearCompletedOperation = () => {
      if (persistenceQueues.get(id) === currentOperation) {
        persistenceQueues.delete(id)
      }
    }
    void currentOperation.then(clearCompletedOperation, clearCompletedOperation)

    return currentOperation
  }

  /**
   * Currently active conversation id.
   */
  const activeConversationId = ref<string | null>(null)

  /**
   * Get current active conversation object.
   * Computed from activeConversationId, automatically syncs with state changes.
   */
  const activeConversation = computed<Conversation | null>(() => {
    const id = activeConversationId.value
    if (!id) return null

    const info = conversations.value.find((c) => c.id === id)
    if (!info) return null

    const engine = workingEngines.get(id)
    if (!engine) return null

    return { ...info, engine }
  })

  /**
   * 保存指定会话的消息到存储层。
   *
   * 注意：此函数只会对已加载到内存中的会话生效。如果会话尚未被打开或切换过，
   * 其消息引擎不在内存中，调用此函数不会有任何效果。
   *
   * @param id - 会话 ID，如果不提供则使用当前活跃会话
   */
  const saveConversationMessages = (id: string, messages: ChatMessage[], dirtyOnly = false): Promise<void> => {
    const autoSave = autoSaves.get(id)
    const revision = autoSave?.revision ?? 0
    if (dirtyOnly && (!autoSave || autoSave.savedRevision >= revision)) return Promise.resolve()

    return enqueuePersistence(id, async () => {
      // An earlier queued write may have saved this same revision.
      if (dirtyOnly && autoSave && autoSave.savedRevision >= revision) return
      if (!storage?.saveMessages) return

      const conversation = conversations.value.find((item) => item.id === id)
      if (!conversation) return

      conversation.updatedAt = Date.now()
      await storage.saveConversation?.(conversation)
      await storage.saveMessages(id, messages)
      if (autoSave) autoSave.savedRevision = revision
    })
  }

  const saveMessages = async (id?: string): Promise<void> => {
    assertActive()
    if (!storage?.saveMessages) return
    const conversationId = id || activeConversationId.value

    if (!conversationId) return

    const engine = workingEngines.get(conversationId)
    if (!engine) return

    await saveConversationMessages(conversationId, engine.messages.value)
  }

  /**
   * 为引擎设置自动保存监听器
   */
  const setupAutoSave = (id: string, engine: UseMessageReturn) => {
    if (!options.autoSaveMessages || !storage?.saveMessages) return

    stopAutoSave(id)
    const throttledSave = useThrottleFn(
      () => {
        if (disposed) return
        void saveConversationMessages(id, engine.messages.value, true).catch((error) =>
          console.error('[useConversation] save messages failed:', error),
        )
      },
      options.autoSaveThrottle ?? 1000,
      true,
      true,
    )

    const autoSave: AutoSave = {
      revision: 0,
      savedRevision: 0,
      stop() {
        stopMessageWatcher()
        throttledSave.cancel()
      },
    }
    const onMessagesChanged = () => {
      autoSave.revision++
      if (!disposed) void throttledSave()
    }
    const stopMessageWatcher = autoSaveScope.detached
      ? autoSaveScope.run(() => watch(engine.messages, onMessagesChanged, { deep: true }))
      : engine.subscribe('messages', onMessagesChanged)
    autoSaves.set(id, autoSave)
  }

  const stopAutoSave = (id: string) => {
    autoSaves.get(id)?.stop()
    autoSaves.delete(id)
  }

  const createConversationEngine = (id: string, messageOptions: UseMessageOptions): OwnedMessage => {
    const plugins = messageOptions.plugins ?? []
    const pausePersistencePlugin: UseMessagePlugin = {
      onTurnPause: (context) => saveConversationMessages(id, context.getState().messages),
    }

    const scope = createDetachedScope()
    const lifetime = new AbortController()
    try {
      const engine = scope.run(() => {
        return useOwnedMessage(
          {
            ...messageOptions,
            autoDispose: false,
            plugins: options.autoSaveMessages ? [pausePersistencePlugin, ...plugins] : plugins,
          },
          lifetime.signal,
        )
      })
      if (disposed) engine.dispose()
      assertActive()
      releaseEngine(id)
      assertActive()
      engineResources.set(id, { scope, lifetime, dispose: engine.dispose })
      return {
        ...engine,
        send: (...args) => trackTurn(id, () => engine.send(...args)),
        sendMessage: (...args) => trackTurn(id, () => engine.sendMessage(...args)),
        rerun: (...args) => trackTurn(id, () => engine.rerun(...args)),
        dispatchCommand: (...args) => trackTurn(id, () => engine.dispatchCommand(...args)),
      }
    } catch (error) {
      scope.stop()
      lifetime.abort()
      throw error
    }
  }

  /**
   * Load initial conversation list from storage (if provided).
   */
  if (storage?.loadConversations) {
    const loadVersion = conversationListVersion
    Promise.resolve(storage.loadConversations())
      .then((list) => {
        if (disposed || loadVersion !== conversationListVersion) {
          return conversations.value
        }

        const availableList = (list ?? []).filter((conversation) => !deletedConversationIds.has(conversation.id))

        // 存储为空时仍返回加载期间创建的内存会话
        if (!availableList.length) {
          return conversations.value
        }

        // 如果当前内存中的会话列表为空，直接使用加载的列表
        if (conversations.value.length === 0) {
          conversations.value = availableList
          return conversations.value
        }

        // 合并策略：内存数据优先于存储数据
        // 1. 保留内存中已存在的会话（不会被存储数据覆盖）
        // 2. 添加存储中存在但内存中不存在的会话
        // 这样可以避免覆盖在 loadConversations 完成之前通过 createConversation 创建的会话
        const merged = new Map(conversations.value.map((c) => [c.id, c]))
        availableList.forEach((c) => {
          if (!merged.has(c.id)) {
            merged.set(c.id, c)
          }
        })
        conversations.value = Array.from(merged.values())

        // 确保 activeConversation 对应的会话在合并后的列表中
        // 如果 activeConversationId 存在但对应的会话不在列表中，说明可能被意外删除
        // 这种情况下，activeConversation 会自动变为 null（通过 computed 属性）
        return conversations.value
      })
      .then((loadedList) => {
        if (!disposed && loadVersion === conversationListVersion) {
          options.onLoad?.(loadedList)
        }
      })
      .catch((error) => {
        console.error('[useConversation] loadConversations failed:', error)
      })
  }

  /**
   * Ensure an engine instance exists for the given conversation id.
   * If not, it will be created using stored messages (when storage is available).
   */
  const ensureEngine = async (
    id: string,
    overrideOptions?: UseMessageOptions,
  ): Promise<UseMessageReturn | undefined> => {
    assertActive()
    const version = getConversationVersion(id)
    const existing = workingEngines.get(id)
    if (existing) return existing

    let initialMessages: ChatMessage[] =
      overrideOptions?.initialMessages ?? options.useMessageOptions.initialMessages ?? []

    if (storage?.loadMessages) {
      try {
        initialMessages = await storage.loadMessages(id)
      } catch (error) {
        console.error('[useConversation] loadMessages failed:', error)
      }
    }

    assertActive()
    if (
      requestedConversationId !== id ||
      version !== getConversationVersion(id) ||
      !conversations.value.some((conversation) => conversation.id === id)
    ) {
      return undefined
    }
    const cached = workingEngines.get(id)
    if (cached) return cached

    const engine = createConversationEngine(id, {
      ...options.useMessageOptions,
      ...overrideOptions,
      initialMessages,
    })

    workingEngines.set(id, engine)
    setupAutoSave(id, engine)

    return engine
  }

  /**
   * 生成唯一ID
   */
  function generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 9)
  }

  const createConversation = (params?: {
    id?: string
    title?: string
    metadata?: Record<string, unknown>
    useMessageOptions?: Partial<UseMessageOptions>
  }): Conversation => {
    assertActive()

    const { id = generateId(), title, metadata, useMessageOptions } = params || {}
    deletedConversationIds.delete(id)
    invalidateConversation(id)

    const now = Date.now()
    const info: ConversationInfo = {
      id,
      title,
      createdAt: now,
      updatedAt: now,
      metadata,
    }
    conversations.value.unshift(info)

    let engine: OwnedMessage
    try {
      assertActive()
      engine = createConversationEngine(id, {
        ...options.useMessageOptions,
        ...useMessageOptions,
      })
    } catch (error) {
      const index = conversations.value.findIndex((item) => toRaw(item) === info)
      if (index !== -1) conversations.value.splice(index, 1)
      throw error
    }
    workingEngines.set(id, engine)
    setupAutoSave(id, engine)

    // Commit the active conversation before calling storage, which can synchronously stop the owner.
    requestedConversationId = id
    activeConversationId.value = id
    void saveConversationMessages(id, engine.messages.value).catch((error) => {
      console.error('[useConversation] save initial messages failed:', error)
    })

    const active = activeConversation.value
    return active?.engine === engine ? active : { ...info, engine }
  }

  const clearInactiveEngines = (cleanupOptions?: { excludeId?: string }) => {
    const { excludeId } = cleanupOptions || {}

    workingEngines.forEach((engine, key) => {
      if (excludeId && key === excludeId) return

      if (engine.canStartTurn.value && !activeTurns.has(key)) {
        // Preserve the latest auto-saved state before cancelling its trailing timer.
        void saveConversationMessages(key, engine.messages.value, true).catch((error) =>
          console.error('[useConversation] save messages failed:', error),
        )
        stopAutoSave(key)
        releaseEngine(key)
        workingEngines.delete(key)
      }
    })
  }

  const disposeEngine = (engine: UseMessageReturn, id: string): void => {
    const abortPromise = engine.canStartTurn.value ? undefined : engine.abortRequest().catch(() => undefined)
    releaseEngine(id)
    void abortPromise
  }

  /**
   * Switch active conversation by id.
   */
  const switchConversation = async (id: string): Promise<Conversation | null> => {
    assertActive()
    if (!id) return null

    const conversation = conversations.value.find((c) => c.id === id)
    if (!conversation) return null
    requestedConversationId = id
    if (activeConversationId.value === id) return activeConversation.value

    // Ensure active conversation has an engine (lazy creation from storage).
    const engine = await ensureEngine(id)
    assertActive()
    if (!engine || requestedConversationId !== id || !conversations.value.some((item) => item.id === id)) {
      return null
    }

    // Cleanup engines that are not active and not processing.
    // This helps to release memory for engines that are no longer in use.
    clearInactiveEngines({ excludeId: id })

    activeConversationId.value = id

    return activeConversation.value
  }

  /**
   * Close a conversation and optionally fall back to another one.
   */
  const deleteConversation = async (id: string) => {
    assertActive()
    const idx = conversations.value.findIndex((c) => c.id === id)
    if (idx === -1) return
    deletedConversationIds.add(id)
    invalidateConversation(id)
    if (requestedConversationId === id) requestedConversationId = null

    // Notify the running request, then dispose without waiting for a provider
    // that may ignore AbortSignal.
    const engine = workingEngines.get(id)
    if (engine) disposeEngine(engine, id)

    // Stop auto-save watcher before removing engine
    stopAutoSave(id)
    workingEngines.delete(id)

    conversations.value.splice(idx, 1)

    // Clear active state before waiting for persistence so consumers never
    // observe an active id whose conversation has already been removed.
    if (activeConversationId.value === id) {
      activeConversationId.value = null
      clearInactiveEngines()
    }

    // Serialize deletion with both pending and later saves for this id. A new
    // conversation with the same id can then persist only after deletion.
    const deletion = enqueuePersistence(id, async () => {
      await storage?.deleteConversation?.(id)
    })

    await deletion
  }

  /**
   * Clear all conversations and their messages.
   */
  const clear = () => {
    assertActive()
    conversationListVersion += 1
    requestedConversationId = null
    const ids = conversations.value.map((c) => c.id)
    ids.forEach((id) => {
      deletedConversationIds.add(id)
      invalidateConversation(id)
    })
    autoSaves.forEach((save) => save.stop())
    workingEngines.forEach(disposeEngine)
    conversations.value = []
    workingEngines.clear()
    autoSaves.clear()
    engineResources.clear()
    activeConversationId.value = null
    for (const id of ids) {
      void enqueuePersistence(id, async () => {
        await storage?.deleteConversation?.(id)
      }).catch((error) => {
        console.error('[useConversation] clear persisted conversation failed:', error)
      })
    }
  }

  /**
   * Update conversation title and persist it via storage.
   */
  const updateConversationTitle = (id: string, title?: string) => {
    assertActive()
    const info = conversations.value.find((c) => c.id === id)
    if (!info) return

    info.title = title
    info.updatedAt = Date.now()
    void enqueuePersistence(id, async () => {
      await storage?.saveConversation?.(info)
    }).catch((error) => {
      console.error('[useConversation] update title failed:', error)
    })
  }

  /**
   * Convenience method: send message to active conversation.
   */
  const sendMessage = async (content: string): Promise<void> => {
    assertActive()
    return activeConversation.value?.engine.sendMessage(content) ?? Promise.resolve()
  }

  const rerunMessage = (id: string, target: ChatMessage, replacement?: ChatMessage): Promise<boolean> => {
    const engine = workingEngines.get(id)
    if (!engine) return Promise.resolve(false)
    return engine.rerun(target, replacement)
  }

  /**
   * Convenience method: abort request of active conversation.
   */
  const abortActiveRequest = async () => {
    await activeConversation.value?.engine.abortRequest()
  }

  const dispose = (): Promise<void> => {
    if (closing) return closing
    disposed = true
    requestedConversationId = null
    conversationListVersion++
    const engines = [...workingEngines]
    closing = Promise.resolve().then(async () => {
      const failures: unknown[] = []
      try {
        const results = await stopped
        results.forEach((result) => {
          if (result.status === 'rejected') failures.push(result.reason)
        })
        // Hooks can still be running after the engine changes request state.
        await Promise.allSettled([...pendingTurns])
        await nextTick()
      } finally {
        autoSaves.forEach((autoSave) => autoSave.stop())
        autoSaveScope.stop()
        // Seal the observable transcript before handing it to async storage.
        engineResources.forEach((_, id) => releaseEngine(id))
      }

      try {
        const saved = await Promise.allSettled(
          engines.map(([id, engine]) => saveConversationMessages(id, engine.messages.value, true)),
        )
        saved.forEach((result) => {
          if (result.status === 'rejected') failures.push(result.reason)
        })
        const pending = await Promise.allSettled([...persistenceQueues.values()])
        pending.forEach((result) => {
          if (result.status === 'rejected') failures.push(result.reason)
        })
      } finally {
        autoSaves.clear()
      }
      if (failures.length) throw Object.assign(new Error('Conversation disposal failed.'), { errors: failures })
    })
    // Signal the turns before a synchronous observer or pending hook can resume them.
    const stopped = Promise.allSettled(engines.map(([, engine]) => engine.abortForDisposal()))
    // Vue watchers created by plugin onInit belong to the conversation owner.
    engineResources.forEach(({ scope, dispose }, id) => {
      scope.stop()
      if (!activeTurns.has(id)) dispose()
    })
    return closing
  }

  registerScopeDispose(() => {
    void dispose().catch((error) => console.error('[useConversation] disposal failed:', error))
  })

  return {
    dispose,
    conversations,
    activeConversationId,
    activeConversation,

    createConversation,
    switchConversation,
    deleteConversation,
    clear,
    updateConversationTitle,
    saveMessages,
    rerunMessage,

    sendMessage,
    abortActiveRequest,
  }
}
