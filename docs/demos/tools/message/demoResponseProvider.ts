import { sseStreamToGenerator, type ChatCompletion, type MessageRequestBody } from '@opentiny/tiny-robot-kit'
import { demoChatCompletion, demoChatReply } from '../../chat/shared/demoChatReply'

const isIsolatedPreview = typeof window !== 'undefined' && window.origin === 'null'
const runtimeBase = typeof document === 'undefined' ? 'http://localhost' : document.baseURI
const apiUrl = new URL(`${import.meta.env.BASE_URL}api/chat/completions`, runtimeBase)

async function requestCompletion(request: MessageRequestBody, signal: AbortSignal, stream: boolean) {
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...request, stream }),
    signal,
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`)
  return response
}

export async function demoStreamingResponse(request: MessageRequestBody, signal: AbortSignal) {
  if (isIsolatedPreview) return demoChatReply(request, signal)
  return sseStreamToGenerator(await requestCompletion(request, signal, true), { signal })
}

export async function demoNonStreamingResponse(
  request: MessageRequestBody,
  signal: AbortSignal,
): Promise<ChatCompletion> {
  if (isIsolatedPreview) {
    signal.throwIfAborted()
    return demoChatCompletion(request)
  }
  const response = await requestCompletion(request, signal, false)
  return response.json()
}
