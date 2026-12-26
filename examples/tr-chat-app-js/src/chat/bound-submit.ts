import type { ChatRuntime } from '@opentiny/tiny-robot-chat'
import type { TrChatHTMLElement } from '@opentiny/tiny-robot-chat/experimental'

interface BoundSubmitOptions {
  getRuntime: () => ChatRuntime | undefined
  getChatElement: () => TrChatHTMLElement | null
  openPanel: () => void | Promise<void>
  waitForElement: () => Promise<TrChatHTMLElement>
  ready: (element: TrChatHTMLElement) => Promise<unknown>
  beforeSend: () => void
  text: string
  busyStrategy?: 'abort-and-send' | 'new-conversation'
  isDisposed?: () => boolean
}

class NavigationRevisionError extends Error {
  constructor() {
    super('对话接入配置错误：Runtime 必须提供有效的 conversationNavigationRevision，请联系应用维护者。')
  }
}

// Bind to the runtime and navigation revision before any asynchronous UI operation.
export async function submitToBoundConversation(options: BoundSubmitOptions): Promise<void> {
  const runtime = options.getRuntime()
  if (!runtime) throw new Error('对话未就绪，请稍后重试。')
  let revision = runtime.conversationNavigationRevision?.value
  if (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 0) {
    throw new NavigationRevisionError()
  }
  let conversationId = runtime.activeConversation.value?.id ?? null
  let element = options.getChatElement()
  const assertTarget = () => {
    if (
      options.isDisposed?.() ||
      options.getRuntime() !== runtime ||
      (runtime.activeConversation.value?.id ?? null) !== conversationId ||
      runtime.conversationNavigationRevision?.value !== revision ||
      (element && (options.getChatElement() !== element || (element.runtime && element.runtime !== runtime)))
    ) {
      throw new Error('对话目标已变化，请在当前会话重新提交。')
    }
  }
  assertTarget()
  await options.openPanel()
  assertTarget()
  const mountedElement = await options.waitForElement()
  assertTarget()
  element = mountedElement
  assertTarget()
  await options.ready(element)
  assertTarget()
  if (element.runtime !== runtime) throw new Error('对话运行时已变化，请重新提交。')

  if (runtime.activeConversation.value?.requestState === 'processing') {
    if (options.busyStrategy === 'new-conversation') {
      const previous = conversationId
      await runtime.actions.createConversation()
      const next = runtime.activeConversation.value?.id ?? null
      if (!next || next === previous) throw new Error('未能创建新会话，请重新提交。')
      conversationId = next
      revision += 1
    } else {
      await runtime.actions.abort?.()
    }
    assertTarget()
  }
  options.beforeSend()
  assertTarget()
  if (!(await element.send({ text: options.text }))) throw new Error('tr-chat 未接受本次发送请求，请稍后重试。')
  // Sending into an empty conversation may legitimately create it; don't focus
  // a newly selected conversation after the asynchronous send returns.
  if (
    !options.isDisposed?.() &&
    options.getRuntime() === runtime &&
    options.getChatElement() === element &&
    runtime.conversationNavigationRevision?.value === revision &&
    (conversationId === null || runtime.activeConversation.value?.id === conversationId)
  ) {
    void element.focusInput()
  }
}

// QuickAssist closes its popover before calling the adapter. Keep a visible
// status for recoverable errors rather than only logging the rejected promise.
export function createSubmitFeedback() {
  let alert: HTMLElement | undefined
  let generation = 0
  const removeAlert = () => {
    alert?.remove()
    alert = undefined
  }
  return {
    // Starting a new submission or disposing invalidates older pending feedback.
    clear() {
      generation++
      removeAlert()
      return generation
    },
    show(submission: number, error?: unknown) {
      if (submission !== generation) return
      removeAlert()
      alert = document.createElement('div')
      alert.setAttribute('role', 'alert')
      alert.textContent =
        error instanceof NavigationRevisionError ? error.message : '对话目标已变化或发送未成功，请在当前会话重新提交。'
      Object.assign(alert.style, {
        position: 'fixed',
        top: '16px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: '1600',
        padding: '10px 16px',
        borderRadius: '8px',
        background: '#fffbe6',
        color: '#664d03',
        border: '1px solid #ffe58f',
      })
      document.body.append(alert)
    },
  }
}
