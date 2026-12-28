import { reactive, onUnmounted, ref } from 'vue'
import type {
  SpeechHookOptions,
  SpeechHandlerResult,
  SpeechState,
  SpeechCallbacks,
  SpeechHandler,
} from './speech.types'
import {
  claimNativeSessionOnStart,
  ownsNativeSession,
  registerNativeDispose,
  startWithNativeOwner,
  WebSpeechHandler,
} from './webSpeechHandler'

/**
 * 语音识别处理 Hook
 * 支持内置 Web Speech API 和自定义语音处理器
 * 通过 customHandler 参数切换实现，默认使用内置的 Web Speech API
 *
 * @param options 语音识别配置
 * @param onSessionStart 初始化本轮状态，浏览器启动事件可能晚于停止请求
 * @returns 语音识别控制器
 */
export function useSpeechHandler(options: SpeechHookOptions, onSessionStart?: () => void): SpeechHandlerResult {
  // 使用 ref 存储 options，确保能获取最新值
  const optionsRef = ref(options)
  let disposed = false
  let activeCallbacks: SpeechCallbacks | undefined
  let pendingStart: SpeechCallbacks | undefined
  let stopping = false
  let notifyingEnd = false
  let nativeStopPending = false
  let restartRequested = false
  let restartTimer: ReturnType<typeof setTimeout> | undefined
  let completeStop: (() => void) | undefined
  let cancelSession: (() => void) | undefined
  let stopCompleted = false

  // 语音识别状态
  const speechState = reactive<SpeechState>({
    isRecording: false,
    isSupported: false,
    error: undefined,
  })

  // 检查是否支持（对于内置 Handler，提前检查避免无效创建）
  const isBuiltinSupported = WebSpeechHandler.isSupported()
  speechState.isSupported = options.customHandler ? options.customHandler.isSupported() : isBuiltinSupported

  // 选择语音处理器：如果提供了 customHandler，直接使用；否则在支持的情况下创建 WebSpeechHandler
  const customHandler = options.customHandler
  const nativeHandler = !customHandler && isBuiltinSupported ? new WebSpeechHandler(options) : null
  const handler: SpeechHandler | null = customHandler ?? nativeHandler
  // 子类覆写启停方法后仍遵循自定义处理器的停止契约。
  // 委托原生启动且继承 stop 的子类由当前原生会话决定是否等待。
  const usesNativeStop = handler instanceof WebSpeechHandler && handler.stop === WebSpeechHandler.prototype.stop

  const stopSession = () => {
    const callbacks = activeCallbacks
    if (!callbacks || !handler || stopping || stopCompleted) return
    stopping = true
    const onStopError = (error: unknown) => {
      callbacks.onError(error instanceof Error ? error : new Error('停止语音识别失败'))
    }
    try {
      const finish = completeStop
      const waitsForNativeEnd = usesNativeStop && ownsNativeSession(handler, callbacks)
      nativeStopPending = waitsForNativeEnd
      if (usesNativeStop && !waitsForNativeEnd) {
        // 等本轮委托启动完成，避免误停共享处理器上其他 Hook 的会话。
        if (pendingStart !== callbacks) finish?.()
        return
      }
      const completion = handler.stop()
      // 原生识别器通过 onEnd 收尾，自定义处理器也可以通过返回 Promise 等待尾段。
      if (waitsForNativeEnd) return
      if (completion) void completion.then(finish, onStopError)
      else finish?.()
    } catch (error) {
      onStopError(error)
    }
  }

  // 开始录音
  const start = () => {
    if (disposed) return
    if (notifyingEnd) {
      restartRequested = true
      return
    }
    if (restartTimer !== undefined) {
      if (activeCallbacks && stopCompleted) return
      clearTimeout(restartTimer)
      restartTimer = undefined
    }
    if (!speechState.isSupported || !handler) {
      const error = new Error('语音识别不受支持')
      speechState.error = error
      optionsRef.value.onError?.(error)
      return
    }

    // 如果正在录音，先停止再重新开始
    if (activeCallbacks) {
      if (speechState.isRecording || stopping) {
        restartRequested = true
        stopSession()
        return
      }
      if (!stopCompleted) return
    }

    restartRequested = false
    // 创建回调函数集合 - 使用函数形式，每次调用时获取最新的 options
    const isCurrent = () => !disposed && activeCallbacks === callbacks
    let ended = false
    const notifyEnd = (transcript?: string) => {
      if (ended) return
      ended = true
      speechState.isRecording = false
      if (!disposed) optionsRef.value.onEnd?.(transcript)
    }
    const callbacks: SpeechCallbacks = {
      onStart: () => {
        if (usesNativeStop) claimNativeSessionOnStart(handler, callbacks)
        if (!isCurrent() || stopping || ended || speechState.isRecording) return
        speechState.isRecording = true
        speechState.error = undefined
        optionsRef.value.onStart?.()
      },
      onInterim: (transcript) => {
        if (isCurrent()) optionsRef.value.onInterim?.(transcript)
      },
      onFinal: (transcript) => {
        if (isCurrent()) optionsRef.value.onFinal?.(transcript)
      },
      onEnd: (transcript) => {
        if (!isCurrent()) return
        const restartImmediately = nativeStopPending
        clearTimeout(restartTimer)
        activeCallbacks = undefined
        stopping = false
        nativeStopPending = false
        notifyingEnd = true
        try {
          notifyEnd(transcript)
        } finally {
          notifyingEnd = false
        }
        // speech-end 的监听方仍可取消重启或主动开始下一轮。
        if (!restartRequested || disposed || activeCallbacks) return
        if (restartImmediately) {
          queueMicrotask(() => {
            if (disposed || activeCallbacks || !restartRequested) return
            restartRequested = false
            start()
          })
        } else {
          restartRequested = false
          // 短暂延迟后重新开始
          restartTimer = setTimeout(start, 200)
        }
      },
      onError: (error) => {
        if (!isCurrent()) return
        activeCallbacks = undefined
        stopping = false
        nativeStopPending = false
        restartRequested = false
        speechState.error = error
        speechState.isRecording = false
        optionsRef.value.onError?.(error)
      },
    }
    activeCallbacks = callbacks
    if (usesNativeStop) {
      registerNativeDispose(callbacks, () => {
        if (!isCurrent()) return
        clearTimeout(restartTimer)
        restartTimer = undefined
        activeCallbacks = undefined
        stopping = false
        nativeStopPending = false
        restartRequested = false
        stopCompleted = true
        speechState.isRecording = false
      })
    }
    stopCompleted = false
    completeStop = () => {
      if (!isCurrent()) return
      if (restartRequested) {
        // 重启等待期间保留旧回调，兼容处理器在停止返回后交付尾段。
        stopping = false
        stopCompleted = true
        restartTimer = setTimeout(() => {
          if (!isCurrent() || !restartRequested) return
          restartTimer = undefined
          activeCallbacks = undefined
          stopping = false
          restartRequested = false
          start()
        }, 200)
        notifyEnd()
        if (!restartRequested || !isCurrent()) {
          clearTimeout(restartTimer)
          restartTimer = undefined
          stopping = false
        }
      } else {
        stopping = false
        stopCompleted = true
        // 兼容停止返回后才通过回调交付尾段的处理器。
        notifyEnd()
      }
    }
    cancelSession = () => {
      activeCallbacks = undefined
      stopping = false
      try {
        void handler.stop()?.catch(() => undefined)
      } catch {
        // 取消等待后，旧处理器的失败不能影响下一轮。
      }
      notifyEnd()
    }
    const finishStart = () => {
      if (pendingStart === callbacks) pendingStart = undefined
      if (!isCurrent()) {
        // 卸载或启动失败后，仍须停止本轮异步创建的原生会话。
        if (usesNativeStop && ownsNativeSession(handler, callbacks)) {
          try {
            handler.stop()
          } catch {
            // 已结束的回调不能再报告停止错误。
          }
        }
      } else if (stopping && !nativeStopPending) {
        stopping = false
        stopSession()
      }
    }
    const onStartError = (error: unknown) => {
      try {
        callbacks.onError(error instanceof Error ? error : new Error('启动失败'))
      } finally {
        if (usesNativeStop) finishStart()
      }
    }
    if (usesNativeStop) pendingStart = callbacks
    onSessionStart?.()
    try {
      if (usesNativeStop) {
        const completion = startWithNativeOwner(handler, callbacks)
        if (completion) void completion.then(finishStart, onStartError)
        else finishStart()
      } else void handler.start(callbacks)?.catch(onStartError)
    } catch (error) {
      onStartError(error)
    }
  }

  // 停止录音
  const stop = () => {
    const waitingForRestart = restartTimer !== undefined
    restartRequested = false
    clearTimeout(restartTimer)
    restartTimer = undefined
    if (waitingForRestart) {
      stopping = false
      return
    }
    if (stopping && !usesNativeStop) {
      cancelSession?.()
      return
    }
    stopSession()
  }

  // 组件卸载时清理资源
  onUnmounted(() => {
    disposed = true
    clearTimeout(restartTimer)
    // 如果正在录音，先停止
    if (nativeHandler) {
      nativeHandler.dispose()
    } else {
      if (!stopping) stopSession()
      else if (!usesNativeStop) cancelSession?.()
      // 卸载时不触发 onEnd 回调，避免不必要的副作用
    }
    activeCallbacks = undefined
    speechState.isRecording = false
  })

  return {
    speechState,
    start,
    stop,
  }
}
