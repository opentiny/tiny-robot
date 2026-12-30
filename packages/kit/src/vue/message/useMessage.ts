import { isReactive, isReadonly, ref, toRaw, watch } from 'vue'
import { createVueMessageAdapter } from '../../message/adapters'
import { createMessageEngine } from '../../message/core'
import {
  AfterRequestContext as CoreAfterRequestContext,
  BasePluginContext as CoreBasePluginContext,
  BeforeRequestContext as CoreBeforeRequestContext,
  RequestPreparedContext as CoreRequestPreparedContext,
  DeepReadonly,
  ChatMessage as CoreChatMessage,
  ChatResponseChunk,
  MessageEngineInitContext as CoreMessageEngineInitContext,
  ResponseProvider as CoreResponseProvider,
  CreateMessageEngineOptions,
  MessageEnginePlugin,
} from '../../message/types'
import { ChatMessage } from '../../types'
import type { VueMessagePluginRuntime } from './types.internal'
import { registerScopeDispose } from '../scope'
import {
  ChatCompletion,
  CompletionChoice,
  MessageRequestBody,
  UseMessageOptions,
  UseMessagePlugin,
  UseMessageReturn,
  BasePluginContext as VueBasePluginContext,
} from './types'

const createVueMessage = (
  options: UseMessageOptions,
  lifetime?: AbortSignal,
): UseMessageReturn & { abortForDisposal(): Promise<void> } => {
  const {
    initialMessages = [],
    autoDispose = true,
    requestMessageFields = [],
    requestMessageFieldsExclude = ['state', 'metadata', 'loading'],
    plugins = [],
    responseProvider: initialResponseProvider,
    trace,
    onCompletionChunk,
  } = options

  const adapter = createVueMessageAdapter()
  const mutate = adapter.mutate
  adapter.mutate = (...args) => {
    if (!lifetime?.aborted) mutate(...args)
  }
  lifetime?.addEventListener(
    'abort',
    () => {
      // Cancelled hooks can retain mutable message references; detach the final public snapshot.
      adapter.messages.value = adapter.getState().messages
    },
    { once: true },
  )

  const resolveReactiveMessage = (message: ChatMessage) => {
    if (isReactive(message) && !isReadonly(message)) return message
    return (adapter.messages.value.find(
      (item) => item === message || toRaw(item) === message || toRaw(item) === toRaw(message),
    ) ?? message) as ChatMessage
  }

  const createVueBaseContext = (context: CoreBasePluginContext): VueBasePluginContext => {
    return {
      getState: () => {
        const state = context.getState()
        return {
          ...state,
          messages: state.messages.map((message) => resolveReactiveMessage(message as ChatMessage)),
        }
      },
      messages: adapter.messages.value as ChatMessage[],
      currentTurn: context.currentTurn.map((message) => resolveReactiveMessage(message as ChatMessage)),
      turnId: context.turnId,
      requestState: adapter.requestState.value,
      processingState: adapter.processingState.value,
      isPaused: adapter.isPaused.value,
      canStartTurn: adapter.canStartTurn.value,
      plugins,
      setRequestState: context.setRequestState,
      abortSignal: context.abortSignal,
      customContext: context.customContext,
      setCustomContext: context.setCustomContext,
      createMessage: context.createMessage,
      mutate: context.mutate,
    }
  }

  const createCorePlugin = (plugin: UseMessagePlugin): MessageEnginePlugin => {
    const basePlugin = plugin as UseMessagePlugin & {
      __corePluginFactory?: (runtime: VueMessagePluginRuntime) => MessageEnginePlugin
    }

    if (typeof basePlugin.__corePluginFactory === 'function') {
      return basePlugin.__corePluginFactory({
        createCorePlugin,
        createVueBaseContext,
        resolveReactiveMessage,
      })
    }

    const {
      name,
      disabled,
      onInit,
      onDispose,
      onTurnResume,
      onTurnPause,
      commands,
      onTurnStart,
      onTurnEnd,
      onTurnAbort,
      onBeforeRequest,
      onRequestPrepared,
      onAfterRequest,
      onCompletionChunk,
      onError,
      onFinally,
    } = plugin

    const corePlugin: MessageEnginePlugin = {}

    if (name !== undefined) {
      corePlugin.name = name
    }

    if (disabled !== undefined) {
      corePlugin.disabled =
        typeof disabled === 'function' ? (context) => disabled(createVueBaseContext(context)) : disabled
    }

    if (onInit) {
      corePlugin.onInit = (context: CoreMessageEngineInitContext) => {
        onInit({
          initialMessages: context.initialMessages.map((message) => resolveReactiveMessage(message as ChatMessage)),
          requestState: context.requestState,
          processingState: context.processingState,
          turnId: context.turnId,
          currentTurn: context.currentTurn.map((message) => resolveReactiveMessage(message as ChatMessage)),
          customContext: context.customContext,
          plugins,
          setTurnId: context.setTurnId,
          setCurrentTurn: (messages) =>
            context.setCurrentTurn(
              messages.map((message) => resolveReactiveMessage(message) as unknown as CoreChatMessage),
            ),
          setCustomContext: context.setCustomContext,
          setRequestState: context.setRequestState,
        })
      }
    }

    if (onDispose) {
      corePlugin.onDispose = onDispose
    }

    if (onTurnResume) {
      corePlugin.onTurnResume = (context) => onTurnResume(createVueBaseContext(context))
    }

    if (onTurnPause) {
      corePlugin.onTurnPause = (context) => onTurnPause(createVueBaseContext(context))
    }

    if (onTurnStart) {
      corePlugin.onTurnStart = (context) => onTurnStart(createVueBaseContext(context))
    }

    if (onTurnEnd) {
      corePlugin.onTurnEnd = (context) => onTurnEnd(createVueBaseContext(context))
    }

    if (onTurnAbort) {
      corePlugin.onTurnAbort = (context) => onTurnAbort(createVueBaseContext(context))
    }

    if (commands) {
      corePlugin.commands = Object.fromEntries(
        Object.entries(commands).map(([commandName, handler]) => [
          commandName,
          (payload, context) =>
            handler(payload, {
              ...createVueBaseContext(context),
              appendMessage: context.appendMessage as (message: ChatMessage | ChatMessage[]) => void,
              requestNext: context.requestNext,
              resumeTurn: context.resumeTurn,
            }),
        ]),
      )
    }

    if (onBeforeRequest) {
      corePlugin.onBeforeRequest = (context: CoreBeforeRequestContext) =>
        onBeforeRequest({
          ...createVueBaseContext(context),
          requestBody: context.requestBody as MessageRequestBody,
        })
    }

    if (onRequestPrepared) {
      corePlugin.onRequestPrepared = (context: CoreRequestPreparedContext) =>
        onRequestPrepared({
          ...createVueBaseContext(context),
          requestBody: context.requestBody as DeepReadonly<MessageRequestBody>,
        })
    }

    if (onAfterRequest) {
      corePlugin.onAfterRequest = (context: CoreAfterRequestContext) =>
        onAfterRequest({
          ...createVueBaseContext(context),
          currentMessage: resolveReactiveMessage(context.currentMessage as ChatMessage),
          lastChoice: context.lastChoice as CompletionChoice,
          appendMessage: context.appendMessage as (message: ChatMessage | ChatMessage[]) => void,
          requestNext: context.requestNext,
        })
    }

    if (onCompletionChunk) {
      corePlugin.onCompletionChunk = (context) =>
        onCompletionChunk({
          ...createVueBaseContext(context),
          currentMessage: resolveReactiveMessage(context.currentMessage as ChatMessage),
          choice: context.choice as CompletionChoice,
          chunk: context.chunk as ChatCompletion,
          updateCurrentMessage: (recipe) => context.updateCurrentMessage((message) => recipe(message as ChatMessage)),
        })
    }

    if (onError) {
      corePlugin.onError = (context) =>
        onError({
          ...createVueBaseContext(context),
          error: context.error,
          appendMessage: context.appendMessage as (message: ChatMessage | ChatMessage[]) => void,
        })
    }

    if (onFinally) {
      corePlugin.onFinally = (context) => onFinally(createVueBaseContext(context))
    }

    return corePlugin
  }

  const onCompletionChunkHandler: CreateMessageEngineOptions['onCompletionChunk'] = (context, runDefault) => {
    if (!onCompletionChunk) {
      return undefined
    }

    return onCompletionChunk(
      {
        ...createVueBaseContext(context),
        currentMessage: resolveReactiveMessage(context.currentMessage as ChatMessage),
        choice: context.choice as CompletionChoice,
        chunk: context.chunk as ChatCompletion,
      },
      runDefault,
    )
  }

  const engine = createMessageEngine(adapter, {
    initialMessages: initialMessages as CoreChatMessage[],
    requestMessageFields,
    requestMessageFieldsExclude,
    responseProvider: initialResponseProvider as CoreResponseProvider<ChatResponseChunk>,
    trace,
    onCompletionChunk: onCompletionChunk ? onCompletionChunkHandler : undefined,
    plugins: plugins.map((plugin) => createCorePlugin(plugin)),
  })

  const responseProvider = ref(initialResponseProvider)

  const stopResponseProviderWatch = watch(
    responseProvider,
    (provider) => {
      engine.setResponseProvider(provider as CoreResponseProvider<ChatResponseChunk>)
    },
    { flush: 'sync' },
  )

  let disposed = false
  const dispose = (): void => {
    if (disposed) return
    disposed = true
    stopResponseProviderWatch()
    engine.dispose()
  }
  if (autoDispose) registerScopeDispose(dispose)

  return {
    requestState: adapter.requestState,
    processingState: adapter.processingState,
    messages: adapter.messages,
    responseProvider,
    isProcessing: adapter.isProcessing,
    isPaused: adapter.isPaused,
    canStartTurn: adapter.canStartTurn,
    sendMessage: engine.sendMessage,
    send: engine.send,
    rerun: (target, replacement) =>
      engine.rerun(
        toRaw(resolveReactiveMessage(target as unknown as ChatMessage)) as unknown as CoreChatMessage,
        replacement
          ? (toRaw(resolveReactiveMessage(replacement as unknown as ChatMessage)) as unknown as CoreChatMessage)
          : undefined,
      ),
    abortRequest: engine.abort,
    abortForDisposal: engine.abortForDisposal,
    dispatchCommand: engine.dispatchCommand,
    subscribe: engine.subscribe,
    dispose,
  } as UseMessageReturn & { abortForDisposal(): Promise<void> }
}

export const useMessage = (options: UseMessageOptions): UseMessageReturn => createVueMessage(options)

/** Internal owner signal seals writes only after the conversation has completed disposal. */
export const useOwnedMessage = (options: UseMessageOptions, lifetime: AbortSignal) =>
  createVueMessage(options, lifetime)
