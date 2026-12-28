import { toRaw } from 'vue'
import type { SpeechCallbacks, SpeechHandler, SpeechConfig, SpeechStartContext } from './speech.types'

const nativeCallbacks = new WeakMap<WebSpeechHandler, SpeechCallbacks>()
const startingCallbacks = new WeakMap<WebSpeechHandler, SpeechCallbacks>()
const callbackOwners = new WeakMap<SpeechCallbacks[keyof SpeechCallbacks], SpeechCallbacks>()
const contextOwners = new WeakMap<SpeechStartContext, SpeechCallbacks>()
const nativeDisposeListeners = new WeakMap<SpeechCallbacks, () => void>()
const notifyingStart = new WeakSet<WebSpeechHandler>()
const sessionOwner = Symbol('speech session owner')
type SessionCallbacks = SpeechCallbacks & { [sessionOwner]?: SpeechCallbacks }

export function startWithNativeOwner(handler: WebSpeechHandler, callbacks: SpeechCallbacks): Promise<void> | void {
  // 绑定当前同步启动调用，避免共享处理器的嵌套启动混淆会话归属。
  // 可枚举标识随回调对象展开复制，在异步初始化后仍关联原始会话。
  const sessionCallbacks: SessionCallbacks = callbacks
  sessionCallbacks[sessionOwner] = callbacks
  callbackOwners.set(callbacks.onStart, callbacks)
  callbackOwners.set(callbacks.onInterim, callbacks)
  callbackOwners.set(callbacks.onFinal, callbacks)
  callbackOwners.set(callbacks.onEnd, callbacks)
  callbackOwners.set(callbacks.onError, callbacks)
  const rawHandler = toRaw(handler)
  const context: SpeechStartContext = { sessionId: Symbol('speech session') }
  contextOwners.set(context, callbacks)
  const previousCallbacks = startingCallbacks.get(rawHandler)
  startingCallbacks.set(rawHandler, callbacks)
  try {
    return handler.start(callbacks, context)
  } finally {
    if (previousCallbacks) startingCallbacks.set(rawHandler, previousCallbacks)
    else startingCallbacks.delete(rawHandler)
  }
}

export function registerNativeDispose(callbacks: SpeechCallbacks, listener: () => void): void {
  nativeDisposeListeners.set(callbacks, listener)
}

export function ownsNativeSession(handler: WebSpeechHandler, callbacks: SpeechCallbacks): boolean {
  return nativeCallbacks.get(toRaw(handler)) === callbacks
}

export function claimNativeSessionOnStart(handler: WebSpeechHandler, callbacks: SpeechCallbacks): void {
  const rawHandler = toRaw(handler)
  if (notifyingStart.has(rawHandler)) nativeCallbacks.set(rawHandler, callbacks)
}

/**
 * 内置 Web Speech API 处理器
 * 基于浏览器原生 Web Speech API 实现的语音识别
 */
export class WebSpeechHandler implements SpeechHandler {
  private recognition?: SpeechRecognition
  private stopping = false

  /**
   * 初始化语音识别实例
   */
  private initialize() {
    // 创建语音识别实例
    const recognition = new (window.webkitSpeechRecognition || window.SpeechRecognition)()
    // 配置识别参数
    recognition.continuous = this.options.continuous ?? false
    recognition.interimResults = this.options.interimResults ?? true
    const lang =
      this.options.lang?.trim() ||
      (typeof document !== 'undefined' && document.documentElement?.lang.trim()) ||
      (typeof navigator !== 'undefined' && navigator.language)
    if (lang) recognition.lang = lang
    return recognition
  }

  constructor(private options: SpeechConfig) {}

  /**
   * 检查浏览器是否支持 Web Speech API
   */
  static isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof (window.webkitSpeechRecognition || window.SpeechRecognition) === 'function'
    )
  }

  /**
   * 检查浏览器是否支持 Web Speech API（实例方法）
   */
  isSupported(): boolean {
    return WebSpeechHandler.isSupported()
  }

  /**
   * 设置语音识别事件处理器
   * @param callbacks 语音识别回调函数集合
   */
  private setupEventHandlers(recognition: SpeechRecognition, callbacks: SpeechCallbacks): void {
    const finals: string[] = []
    let hadInterim = false
    recognition.onstart = () => {
      if (this.recognition !== recognition || this.stopping) return
      notifyingStart.add(this)
      try {
        callbacks.onStart()
      } finally {
        notifyingStart.delete(this)
      }
    }
    recognition.onend = () => {
      if (this.recognition !== recognition) return
      this.cleanup()
      callbacks.onEnd()
    }
    recognition.onresult = ({ results, resultIndex }) => {
      if (this.recognition !== recognition) return
      // 浏览器会在后续事件中保留旧 final，只有未确认过的索引才需要通知。
      for (let i = resultIndex; i < results.length; i++) {
        const result = results[i]
        if (!result.isFinal || finals[i] !== undefined) continue
        const transcript = result[0].transcript
        finals[i] = transcript
        if (transcript) callbacks.onFinal(transcript)
        if (this.recognition !== recognition) return
      }
      const interim = Array.from(results).filter((result) => !result.isFinal)
      const publishPreview = hadInterim || interim.length > 0
      hadInterim = interim.length > 0
      if (publishPreview) callbacks.onInterim(finals.join('') + interim.map((result) => result[0].transcript).join(''))
    }
    recognition.onerror = (event) => {
      if (this.recognition !== recognition) return
      this.cleanup()
      callbacks.onError(new Error(event.error))
    }
  }

  /**
   * 清理事件监听器
   */
  private cleanup(): void {
    if (!this.recognition) return
    const owner = nativeCallbacks.get(this)
    this.recognition.onstart = null
    this.recognition.onend = null
    this.recognition.onresult = null
    this.recognition.onerror = null
    this.recognition = undefined
    this.stopping = false
    nativeCallbacks.delete(this)
    if (owner) nativeDisposeListeners.delete(owner)
  }

  /**
   * 开始语音识别
   * @param callbacks 语音识别回调函数集合
   */
  start(callbacks: SpeechCallbacks, context?: SpeechStartContext): void {
    // Vue 代理应保留给子类，原生识别器和事件回调使用同一个原始实例。
    const handler = toRaw(this)
    if (handler.recognition) {
      callbacks.onError(new Error('语音识别已在运行'))
      return
    }
    if (!this.isSupported()) {
      callbacks.onError(new Error('浏览器不支持语音识别'))
      return
    }
    // 绑定事件处理器
    try {
      const recognition = this.initialize()
      handler.recognition = recognition
      nativeCallbacks.set(
        handler,
        toRaw(
          (context && contextOwners.get(context)) ??
            (callbacks as SessionCallbacks)[sessionOwner] ??
            callbackOwners.get(callbacks.onStart) ??
            callbackOwners.get(callbacks.onInterim) ??
            callbackOwners.get(callbacks.onFinal) ??
            callbackOwners.get(callbacks.onEnd) ??
            callbackOwners.get(callbacks.onError) ??
            startingCallbacks.get(handler) ??
            callbacks,
        ),
      )
      handler.setupEventHandlers(recognition, callbacks)
      recognition.start()
    } catch (error) {
      handler.cleanup()
      callbacks.onError(error instanceof Error ? error : new Error('语音识别启动失败'))
    }
  }

  /**
   * 停止语音识别并清理资源
   */
  stop(): void {
    const handler = toRaw(this)
    if (!handler.recognition || handler.stopping) return
    handler.stopping = true
    try {
      handler.recognition.stop()
    } catch (error) {
      handler.cleanup()
      throw error
    }
  }

  dispose(): void {
    const handler = toRaw(this)
    const recognition = handler.recognition
    const owner = nativeCallbacks.get(handler)
    const onDispose = owner && nativeDisposeListeners.get(owner)
    const shouldStop = !handler.stopping
    handler.cleanup()
    onDispose?.()
    try {
      if (shouldStop) recognition?.stop()
    } catch (error) {
      console.warn('停止语音识别时发生错误:', error)
    }
  }
}
